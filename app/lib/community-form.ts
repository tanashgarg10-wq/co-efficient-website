/** Only named, visible registration fields are sent. Ignore browser autofill extras. */
export function communityFormData(kind: 'join' | 'contact', values: FormData) {
  const value = (name: string) => String(values.get(name) ?? '').trim();
  const contact = { name: value('name'), email: value('email'), phone: value('phone').normalize('NFKC') };
  return kind === 'join' ? {
    ...contact, city: value('city'), occupation: value('occupation'),
    interests: values.getAll('interests').map(String), goal: value('goal'),
    level: value('level'), availability: value('availability'), consent: values.get('consent') === 'yes',
  } : { ...contact, reason: value('reason'), message: value('message') };
}
