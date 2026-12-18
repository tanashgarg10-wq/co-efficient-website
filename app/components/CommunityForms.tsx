"use client";

import { useRef, useState, type FormEvent, type ReactNode } from 'react';
import { ArrowUpRight, CheckCircle2 } from 'lucide-react';
import { formValidationDetails, recordSchema } from '../api/validation';
import { interests } from '../content';
import { communityFormData } from '../lib/community-form';

type FieldErrors = Record<string, string>;
type Attempt = { fingerprint: string; id: string } | null;
type FieldProps = { name: string; label: string; errors: FieldErrors; children: ReactNode; hint?: string };

function Field({ name, label, errors, children, hint }: FieldProps) {
  return <div className={`field community-field ${errors[name] ? 'has-error' : ''}`}>
    <label htmlFor={`community-${name}`}>{label}</label>{children}
    {hint && !errors[name] && <small className="field-hint">{hint}</small>}
    {errors[name] && <small className="field-error" id={`community-${name}-error`}>{errors[name]}</small>}
  </div>;
}

function focusError(form: HTMLFormElement, errors: FieldErrors) {
  requestAnimationFrame(() => {
    const name = Object.keys(errors)[0];
    const element = name ? form.elements.namedItem(name) : null;
    if (element instanceof HTMLElement) element.focus();
    else if (element instanceof RadioNodeList && element[0] instanceof HTMLElement) element[0].focus();
  });
}

function useCommunityForm(kind: 'join' | 'contact') {
  const attempt = useRef<Attempt>(null);
  const savingRef = useRef(false);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [message, setMessage] = useState('');
  const props = (name: string) => ({ name, id: `community-${name}`, 'aria-invalid': !!errors[name], 'aria-describedby': errors[name] ? `community-${name}-error` : undefined });
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (savingRef.current) return;
    const form = event.currentTarget;
    const values = new FormData(form);
    const data = communityFormData(kind, values);
    const fingerprint = JSON.stringify({ kind, data });
    if (!attempt.current || attempt.current.fingerprint !== fingerprint) attempt.current = { fingerprint, id: crypto.randomUUID() };
    const parsed = recordSchema.safeParse({ kind, data, requestId: attempt.current.id, website: '' });
    if (!parsed.success) {
      const detail = formValidationDetails(parsed.error);
      setErrors(detail.fieldErrors); setMessage('Please complete the highlighted fields.'); focusError(form, detail.fieldErrors); return;
    }
    savingRef.current = true; setSaving(true); setErrors({}); setMessage('');
    try {
      const response = await fetch('/api/records', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(parsed.data) });
      const result = await response.json() as { ok?: boolean; saved?: boolean; error?: string; fieldErrors?: FieldErrors };
      if (!response.ok || !result.ok || !result.saved) {
        setErrors(result.fieldErrors ?? {}); setMessage(result.error ?? 'We could not confirm your submission. Please try again.');
        if (result.fieldErrors) focusError(form, result.fieldErrors);
        return;
      }
      window.location.assign('/welcome');
    } catch { setMessage('Your details are still here. Check your connection and try again.'); }
    finally { savingRef.current = false; setSaving(false); }
  }
  return { saving, errors, message, props, submit };
}

export function JoinForm() {
  const { saving, errors, message, props, submit } = useCommunityForm('join');
  return <form className="community-form" onSubmit={submit} noValidate aria-busy={saving}>
    <div className="form-grid">
      <Field name="name" label="Full name" errors={errors}><input {...props('name')} autoComplete="name" required maxLength={100}/></Field>
      <Field name="email" label="Email address" errors={errors}><input {...props('email')} type="email" inputMode="email" autoComplete="email" required maxLength={254}/></Field>
    </div>
    <Field name="phone" label="WhatsApp number" errors={errors} hint="Include your country code, for example +91 98765 43210."><input {...props('phone')} type="tel" autoComplete="tel" required maxLength={40}/></Field>
    <div className="form-grid">
      <Field name="city" label="City" errors={errors}><input {...props('city')} autoComplete="address-level2" required maxLength={120}/></Field>
      <Field name="occupation" label="What do you do?" errors={errors} hint="For example: student, designer, entrepreneur."><input {...props('occupation')} autoComplete="organization-title" required maxLength={100}/></Field>
    </div>
    <fieldset className={`interest-options ${errors.interests ? 'has-error' : ''}`} aria-describedby={errors.interests ? 'community-interests-error' : undefined}>
      <legend>Your interests <small>Choose one or more</small></legend>
      {[...interests, 'Something else'].map(interest => <label key={interest}><input type="checkbox" name="interests" value={interest}/><span>{interest}</span></label>)}
      {errors.interests && <small className="field-error" id="community-interests-error">{errors.interests}</small>}
    </fieldset>
    <Field name="goal" label="What would you like to learn?" errors={errors}><textarea {...props('goal')} required maxLength={1000} rows={3}/></Field>
    <div className="form-grid">
      <Field name="level" label="Experience level" errors={errors}><select {...props('level')} required defaultValue=""><option value="" disabled>Choose a level</option><option>Beginner</option><option>Intermediate</option><option>Advanced</option><option>All levels</option></select></Field>
      <Field name="availability" label="When are you available?" errors={errors}><input {...props('availability')} required maxLength={500} placeholder="For example: weekends"/></Field>
    </div>
    <div><label className="registration-consent"><input {...props('consent')} type="checkbox" value="yes" required/><span>I agree to Co-efficient using these details for my community registration and contacting me about it. <a href="/privacy">Privacy details</a></span></label>{errors.consent && <small className="field-error" id="community-consent-error">{errors.consent}</small>}</div>
    {message && <div className="notice error" role="alert">{message}</div>}
    <button className="button primary" disabled={saving}>{saving ? 'Saving your details…' : 'Continue to WhatsApp'}<ArrowUpRight size={18}/></button>
    <p className="form-footnote"><CheckCircle2 size={15}/> Your details are private. All fields above are required.</p>
  </form>;
}

export function ContactForm() {
  const { saving, errors, message, props, submit } = useCommunityForm('contact');
  return <form className="community-form" onSubmit={submit} noValidate aria-busy={saving}>
    <div className="form-grid"><Field name="name" label="Your name" errors={errors}><input {...props('name')} autoComplete="name" required maxLength={100}/></Field><Field name="email" label="Email address" errors={errors}><input {...props('email')} type="email" autoComplete="email" required maxLength={254}/></Field></div>
    <Field name="phone" label="Phone number (optional)" errors={errors}><input {...props('phone')} type="tel" autoComplete="tel" maxLength={40}/></Field>
    <Field name="reason" label="What’s on your mind?" errors={errors}><select {...props('reason')} required defaultValue=""><option value="" disabled>Choose a reason</option><option>Joining the community</option><option>Starting a group</option><option>Mentor sessions</option><option>Something else</option></select></Field>
    <Field name="message" label="Your message" errors={errors}><textarea {...props('message')} required maxLength={5000} rows={5}/></Field>
    <p className="form-footnote">We use these details to respond to your enquiry. <a href="/privacy">Privacy details</a></p>
    {message && <div className="notice error" role="alert">{message}</div>}
    <button className="button primary" disabled={saving}>{saving ? 'Sending…' : 'Send message'}<ArrowUpRight size={18}/></button>
  </form>;
}
