import { getRegistrationEnabled } from '@/app/auth/actions';
import { RegisterForm } from './register-form';

export default async function RegisterPage() {
  const registrationEnabled = await getRegistrationEnabled();
  return <RegisterForm registrationEnabled={registrationEnabled} />;
}
