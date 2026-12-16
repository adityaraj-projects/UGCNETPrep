import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2 } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { Button } from '../../components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../components/ui/card';
import { Input } from '../../components/ui/input';
import { isSupabaseConfigured } from '../../lib/supabase/client';
import { forgotPasswordSchema, type ForgotPasswordFormValues } from '../../lib/validation';
import { requestPasswordReset } from '../../services/authService';

export function ForgotPasswordPage() {
  const [submittedEmail, setSubmittedEmail] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordFormValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: '' },
  });

  const onSubmit = async (values: ForgotPasswordFormValues) => {
    setErrorMsg(null);
    try {
      if (isSupabaseConfigured) {
        const redirectTo = `${window.location.origin}/reset-password`;
        await requestPasswordReset(values.email, redirectTo);
      }
      setSubmittedEmail(values.email);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to send recovery email.');
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">Reset your password</CardTitle>
        <CardDescription>
          Enter your registered email address to request a recovery link.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {submittedEmail ? (
          <div className="space-y-4 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-sm text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
            <div className="flex items-center gap-2 font-semibold">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              {isSupabaseConfigured ? 'Password Reset Email Dispatched' : 'Recovery Request Validated (Demo Mode)'}
            </div>
            <p className="text-xs leading-relaxed">
              {isSupabaseConfigured
                ? `If an account exists for ${submittedEmail}, check your inbox for the reset link pointing to /reset-password.`
                : `Supabase Auth is not configured in this environment yet. Once configured, recovery links for ${submittedEmail} route to /reset-password.`}
            </p>
            <Button asChild size="sm" variant="outline">
              <Link to="/login">Return to Sign In</Link>
            </Button>
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            {errorMsg && (
              <div
                role="alert"
                className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300"
              >
                {errorMsg}
              </div>
            )}
            <div className="space-y-1.5">
              <label
                htmlFor="forgot-email"
                className="text-sm font-medium text-slate-700 dark:text-slate-200"
              >
                Registered email
              </label>
              <Input
                id="forgot-email"
                type="email"
                placeholder="aspirant@example.com"
                {...register('email')}
              />
              {errors.email && (
                <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">
                  {errors.email.message}
                </p>
              )}
            </div>

            <Button type="submit" className="w-full" disabled={isSubmitting}>
              {isSubmitting ? 'Sending...' : 'Send Recovery Instructions'}
            </Button>
          </form>
        )}

        <p className="text-center text-xs text-slate-500 dark:text-slate-400">
          Remembered your password?{' '}
          <Link
            to="/login"
            className="font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
          >
            Back to Sign In
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
