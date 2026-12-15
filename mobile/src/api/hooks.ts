import { useMutation, useQuery } from '@tanstack/react-query';
import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';

import type { Applicant, Company, MyApplication, MyVacancy, Status, Vacancy, VacancyBrief } from '@/data/types';
import { useAuth } from '@/store/auth';
import { pushResume } from '@/store/session';

import { api } from './http';
import { queryClient } from './query';

type List<T> = { items: T[] };
const NONE: never[] = [];

/** Вкладки не размонтируются, поэтому устаревшее обновляем при возврате на экран */
export function useFresh(query: { isStale: boolean; isFetching: boolean; refetch: () => unknown }, enabled = true) {
  const { isStale, isFetching, refetch } = query;
  useFocusEffect(
    useCallback(() => {
      if (enabled && isStale && !isFetching) refetch();
      // Только сам факт возврата на экран, а не каждое изменение запроса
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [enabled, refetch]),
  );
}

/** Весь список одним лёгким запросом: фильтры и ползунок работают мгновенно и без сети */
export function useVacancies() {
  const query = useQuery({ queryKey: ['vacancies'], queryFn: () => api<List<VacancyBrief>>('GET', '/vacancies?limit=300') });
  return { ...query, items: query.data?.items ?? NONE };
}

export function useVacancy(id: string) {
  return useQuery({ queryKey: ['vacancy', id], queryFn: () => api<Vacancy>('GET', `/vacancies/${id}`) });
}

/** Карточка из списка: показываем её, пока грузятся подробности */
export const briefFromCache = (id: string) =>
  queryClient.getQueryData<List<VacancyBrief>>(['vacancies'])?.items.find((v) => v.id === id);

export const useCompany = (id: string) =>
  useQuery({ queryKey: ['company', id], queryFn: () => api<Company>('GET', `/companies/${id}`) });

export type LegalDoc = { title: string; updated: string; lead: string; sections: { title: string; text?: string[]; points?: string[] }[] };
export const useLegal = (doc: string) =>
  useQuery({ queryKey: ['legal', doc], queryFn: () => api<LegalDoc>('GET', `/legal/${doc}`) });

export function useMyApplications() {
  const enabled = useAuth((s) => !!s.user);
  const query = useQuery({ queryKey: ['applications'], enabled, queryFn: () => api<List<MyApplication>>('GET', '/me/applications') });
  return { ...query, items: query.data?.items ?? NONE };
}

export function useMyVacancies() {
  const enabled = useAuth((s) => !!s.user);
  const query = useQuery({ queryKey: ['my-vacancies'], enabled, queryFn: () => api<List<MyVacancy>>('GET', '/me/vacancies') });
  return { ...query, items: query.data?.items ?? NONE };
}

type Inbox = { vacancy: VacancyBrief; items: Applicant[] };
export const useApplicants = (id: string) =>
  useQuery({ queryKey: ['applicants', id], queryFn: () => api<Inbox>('GET', `/me/vacancies/${id}/applications`) });

const refresh = (...keys: string[]) => Promise.all(keys.map((k) => queryClient.invalidateQueries({ queryKey: [k] })));

function setApplication(id: string, application: Vacancy['application']) {
  queryClient.setQueryData<Vacancy>(['vacancy', id], (v) => v && { ...v, application });
}

export const useApply = (id: string) =>
  useMutation({
    mutationFn: async () => {
      // Отклик копирует резюме с сервера, поэтому сначала отправляем последние правки
      await pushResume();
      return api<NonNullable<Vacancy['application']>>('POST', `/vacancies/${id}/apply`);
    },
    onSuccess: (application) => {
      setApplication(id, application);
      refresh('applications');
    },
  });

export const useWithdraw = (id: string) =>
  useMutation({
    mutationFn: (applicationId: string) => api('DELETE', `/me/applications/${applicationId}`),
    onSuccess: () => {
      setApplication(id, null);
      refresh('applications');
    },
  });

export type NewVacancy = Omit<VacancyBrief, 'id' | 'postedAt' | 'closed' | 'company'> & {
  company: string;
  about: string;
  tasks: string[];
  needs: string[];
};

export const usePublish = () =>
  useMutation({
    mutationFn: (v: NewVacancy) => api<{ id: string }>('POST', '/vacancies', v),
    onSuccess: () => refresh('vacancies', 'my-vacancies', 'company'),
  });

export const useUnpublish = (id: string) =>
  useMutation({
    mutationFn: () => api('DELETE', `/vacancies/${id}`),
    onSuccess: () => refresh('vacancies', 'my-vacancies', 'company'),
  });

export const useSetStatus = (vacancyId: string) =>
  useMutation({
    mutationFn: (v: { id: string; status: Exclude<Status, 'sent'> }) =>
      api<{ id: string; status: Status }>('PATCH', `/applications/${v.id}`, { status: v.status }),
    onSuccess: ({ id, status }) => {
      queryClient.setQueryData<Inbox>(
        ['applicants', vacancyId],
        (d) => d && { ...d, items: d.items.map((a) => (a.id === id ? { ...a, status } : a)) },
      );
      refresh('my-vacancies');
    },
  });
