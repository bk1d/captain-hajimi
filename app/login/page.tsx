import { getRegistrationEnabled } from '@/app/auth/actions';
import { LoginForm } from './login-form';

export default async function LoginPage() {
  const registrationEnabled = await getRegistrationEnabled();
  return <LoginForm registrationEnabled={registrationEnabled} />;
}
