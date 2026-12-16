import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2 } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { Button } from '../../components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../components/ui/card';
import { Input } from '../../components/ui/input';
import { isSupabaseConfigured } from '../../lib/supabase/client';
import { resetPasswordSchema, type ResetPasswordFormValues } from '../../lib/validation';
import { updateAccountPassword } from '../../services/authService';

export function ResetPasswordPage() {
  const [completed, setCompleted] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: '', confirmPassword: '' },
  });

  const onSubmit = async (values: ResetPasswordFormValues) => {
    setErrorMsg(null);
    if (!isSupabaseConfigured) {
      setErrorMsg('Supabase must be configured to apply password updates.');
      return;
    }
    try {
      await updateAccountPassword(values.password);
      setCompleted(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to update password.');
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">Choose a new password</CardTitle>
        <CardDescription>
          Update your NETPrep account credentials after opening your email recovery link.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {completed ? (
          <div className="space-y-4 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-sm text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
            <div className="flex items-center gap-2 font-semibold">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              Password Updated
            </div>
            <p className="text-xs">You can now access your NETPrep workspace with your new password.</p>
            <Button asChild size="sm">
              <Link to="/login">Continue to Sign In</Link>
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
                htmlFor="reset-password"
                className="text-sm font-medium text-slate-700 dark:text-slate-200"
              >
                New password
              </label>
              <Input
                id="reset-password"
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
                htmlFor="reset-confirm"
                className="text-sm font-medium text-slate-700 dark:text-slate-200"
              >
                Confirm new password
              </label>
              <Input
                id="reset-confirm"
                type="password"
                placeholder="Repeat new password"
                {...register('confirmPassword')}
              />
              {errors.confirmPassword && (
                <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">
                  {errors.confirmPassword.message}
                </p>
              )}
            </div>

            <Button type="submit" className="w-full" disabled={isSubmitting}>
              {isSubmitting ? 'Updating...' : 'Update Password'}
            </Button>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
