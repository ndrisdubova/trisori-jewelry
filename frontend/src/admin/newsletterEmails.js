import { useCallback, useEffect, useState } from 'react';
import { adminApi, useServerToken } from './server.js';

export const previewNewsletter = (content, { signal } = {}) =>
  adminApi('/admin/newsletter/emails/preview', { method: 'POST', body: content, signal });
export const sendTestNewsletter = (content, to) =>
  adminApi('/admin/newsletter/emails/test', { method: 'POST', body: { ...content, ...(to ? { to } : {}) } });
export const sendNewsletter = async (content) =>
  (await adminApi('/admin/newsletter/emails', { method: 'POST', body: content })).email;
export const stopNewsletter = async (id) => (await adminApi(`/admin/newsletter/emails/${id}/stop`, { method: 'POST' })).email;
export const resumeNewsletter = async (id) => (await adminApi(`/admin/newsletter/emails/${id}/resume`, { method: 'POST' })).email;
export const failedDeliveries = async (id) => (await adminApi(`/admin/newsletter/emails/${id}/failed`)).failed;

export function useNewsletterEmails() {
  const token = useServerToken();
  const [state, setState] = useState({ emails: [], loading: true, error: '' });

  const reload = useCallback(async () => {
    if (!token) return;
    try {
      const { emails } = await adminApi('/admin/newsletter/emails');
      setState({ emails, loading: false, error: '' });
    } catch (err) {
      setState((s) => ({ ...s, loading: false, error: err.status === 401 ? '' : err.message }));
    }
  }, [token]);

  useEffect(() => {
    reload();
  }, [reload]);

  const sending = state.emails.some((e) => e.status === 'sending');
  useEffect(() => {
    if (!sending) return undefined;
    const timer = setInterval(reload, 2000);
    return () => clearInterval(timer);
  }, [sending, reload]);

  const replace = useCallback(
    (email) => setState((s) => ({ ...s, emails: s.emails.map((e) => (e.id === email.id ? email : e)) })),
    []
  );

  return { ...state, sending, connected: Boolean(token), reload, replace };
}

export const saveNewsletterDraft = async (content) =>
  (await adminApi('/admin/newsletter/emails', { method: 'POST', body: { ...content, draft: true } })).email;
export const updateNewsletter = async (id, content) =>
  (await adminApi(`/admin/newsletter/emails/${id}`, { method: 'PUT', body: content })).email;
export const sendNewsletterDraft = async (id) => (await adminApi(`/admin/newsletter/emails/${id}/send`, { method: 'POST' })).email;
export const deleteNewsletter = (id) => adminApi(`/admin/newsletter/emails/${id}`, { method: 'DELETE' });
