import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2 } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '../../components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../components/ui/card';
import { Input } from '../../components/ui/input';
import { useAuth } from '../../contexts/AuthContext';
import { registerSchema, type RegisterFormValues } from '../../lib/validation';

export function RegisterPage() {
  const { registerAccount } = useAuth();
  const navigate = useNavigate();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [verificationPendingEmail, setVerificationPendingEmail] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      fullName: '',
      email: '',
      targetCycle: 'UGC NET / JRF 2027',
      paper2Subject: '',
      password: '',
      confirmPassword: '',
      acceptTerms: false,
    },
  });

  const onSubmit = async (values: RegisterFormValues) => {
    setSubmitError(null);
    try {
      const result = await registerAccount({
        fullName: values.fullName,
        email: values.email,
        password: values.password,
        targetCycle: values.targetCycle,
        paper2Subject: values.paper2Subject,
      });
      if (result.requiresEmailVerification) {
        setVerificationPendingEmail(values.email);
        return;
      }
      navigate('/student');
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to create account.');
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">Create your NETPrep Aspirant Profile</CardTitle>
        <CardDescription>
          Configure your 2027 target cycle and Paper 2 subject. New registrations receive the
          Student role automatically.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {verificationPendingEmail ? (
          <div className="space-y-4 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-sm text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
            <div className="flex items-center gap-2 font-semibold">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              Verify Your Email to Complete Registration
            </div>
            <p className="text-xs leading-relaxed">
              We sent a verification link to{' '}
              <span className="font-mono font-semibold">{verificationPendingEmail}</span>. Confirm
              your email and then sign in to open your Student Preparation Panel.
            </p>
            <Button asChild size="sm">
              <Link to="/login">Go to Sign In</Link>
            </Button>
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            {submitError && (
              <div
                role="alert"
                className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300"
              >
                {submitError}
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label
                  htmlFor="reg-name"
                  className="text-sm font-medium text-slate-700 dark:text-slate-200"
                >
                  Full name
                </label>
                <Input id="reg-name" placeholder="Ananya Verma" {...register('fullName')} />
                {errors.fullName && (
                  <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">
                    {errors.fullName.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="reg-email"
                  className="text-sm font-medium text-slate-700 dark:text-slate-200"
                >
                  Email address
                </label>
                <Input
                  id="reg-email"
                  type="email"
                  placeholder="ananya@example.com"
                  {...register('email')}
                />
                {errors.email && (
                  <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">
                    {errors.email.message}
                  </p>
                )}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label
                  htmlFor="reg-cycle"
                  className="text-sm font-medium text-slate-700 dark:text-slate-200"
                >
                  Target cycle
                </label>
                <select
                  id="reg-cycle"
                  className="flex h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  {...register('targetCycle')}
                >
                  <option value="UGC NET / JRF 2027">UGC NET / JRF 2027</option>
                  <option value="UGC NET 2027 (Cycle 1)">UGC NET 2027 (Cycle 1)</option>
                  <option value="UGC NET 2027 (Cycle 2)">UGC NET 2027 (Cycle 2)</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="reg-subject"
                  className="text-sm font-medium text-slate-700 dark:text-slate-200"
                >
                  Paper 2 subject (Configurable)
                </label>
                <Input
                  id="reg-subject"
                  placeholder="e.g. Commerce, Economics, CS"
                  {...register('paper2Subject')}
                />
                {errors.paper2Subject && (
                  <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">
                    {errors.paper2Subject.message}
                  </p>
                )}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label
                  htmlFor="reg-password"
                  className="text-sm font-medium text-slate-700 dark:text-slate-200"
                >
                  Password
                </label>
                <Input
                  id="reg-password"
                  type="password"
                  placeholder="8+ chars, 1 uppercase, 1 digit"
                  {...register('password')}
                />
                {errors.password && (
                  <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">
                    {errors.password.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="reg-confirm"
                  className="text-sm font-medium text-slate-700 dark:text-slate-200"
                >
                  Confirm password
                </label>
                <Input
                  id="reg-confirm"
                  type="password"
                  placeholder="Repeat password"
                  {...register('confirmPassword')}
                />
                {errors.confirmPassword && (
                  <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">
                    {errors.confirmPassword.message}
                  </p>
                )}
              </div>
            </div>

            <div className="space-y-1">
              <label className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-400">
                <input
                  type="checkbox"
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600"
                  {...register('acceptTerms')}
                />
                <span>
                  I understand official UGC NET dates and eligibility rules come solely from official
                  NTA notices.
                </span>
              </label>
              {errors.acceptTerms && (
                <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">
                  {errors.acceptTerms.message}
                </p>
              )}
            </div>

            <Button type="submit" className="w-full" disabled={isSubmitting}>
              {isSubmitting ? 'Creating Profile...' : 'Create Profile & Enter Student Panel'}
            </Button>
          </form>
        )}

        <p className="mt-4 text-center text-xs text-slate-500 dark:text-slate-400">
          Already registered?{' '}
          <Link
            to="/login"
            className="font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
          >
            Sign in
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
