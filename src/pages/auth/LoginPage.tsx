import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff, ShieldCheck, UserCheck } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { DemoDataNotice } from '../../components/common/DemoDataNotice';
import { Button } from '../../components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../components/ui/card';
import { Input } from '../../components/ui/input';
import { useAuth } from '../../contexts/AuthContext';
import { loginSchema, type LoginFormValues } from '../../lib/validation';

export function LoginPage() {
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const { signInWithCredentials, signInDemo, isSupabaseReady } = useAuth();
  const navigate = useNavigate();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: '',
      password: '',
      rememberMe: true,
    },
  });

  const onSubmit = async (values: LoginFormValues) => {
    setAuthError(null);
    try {
      const profile = await signInWithCredentials(values.email, values.password);
      navigate(profile.role === 'super_admin' || profile.role === 'admin' ? '/admin' : '/student');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to sign in. Check your credentials.');
    }
  };

  const handleDemoAccess = (role: 'student' | 'super_admin') => {
    signInDemo(role);
    navigate(role === 'super_admin' ? '/admin' : '/student');
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">Sign in to NETPrep</CardTitle>
        <CardDescription>
          Access your UGC NET &amp; JRF 2027 Student Preparation Panel or Admin Console.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <DemoDataNotice
          label={
            isSupabaseReady
              ? 'Production Supabase Auth is active. You may also explore isolated Demo Mode using the quick preview buttons below.'
              : 'Supabase environment variables are not configured yet. Sign-in operates in isolated Demo Mode until VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY are set.'
          }
        />

        <div className="grid gap-2.5 sm:grid-cols-2">
          <Button
            type="button"
            variant="subtle"
            onClick={() => handleDemoAccess('student')}
            className="w-full"
          >
            <UserCheck className="h-4 w-4" />
            Demo Student Panel
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => handleDemoAccess('super_admin')}
            className="w-full"
          >
            <ShieldCheck className="h-4 w-4" />
            Demo Super Admin
          </Button>
        </div>

        <div className="relative flex items-center py-1">
          <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
          <span className="mx-3 text-xs uppercase text-slate-400">Or sign in with email</span>
          <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
        </div>

        {authError && (
          <div
            role="alert"
            className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300"
          >
            {authError}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <label
              htmlFor="login-email"
              className="text-sm font-medium text-slate-700 dark:text-slate-200"
            >
              Email address
            </label>
            <Input
              id="login-email"
              type="email"
              autoComplete="email"
              placeholder="aspirant@example.com"
              {...register('email')}
            />
            {errors.email && (
              <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">
                {errors.email.message}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor="login-password"
                className="text-sm font-medium text-slate-700 dark:text-slate-200"
              >
                Password
              </label>
              <Link
                to="/forgot-password"
                className="text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400"
              >
                Forgot password?
              </Link>
            </div>
            <div className="relative">
              <Input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="Minimum 8 characters"
                className="pr-10"
                {...register('password')}
              />
              <button
                type="button"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-1 top-1/2 flex h-9 w-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {errors.password && (
              <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">
                {errors.password.message}
              </p>
            )}
          </div>

          <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
            <input
              type="checkbox"
              className="h-4 w-4 rounded border-slate-300 text-indigo-600"
              {...register('rememberMe')}
            />
            Keep my session active
          </label>

          <Button type="submit" className="w-full" disabled={isSubmitting}>
            {isSubmitting ? 'Signing in...' : 'Sign in'}
          </Button>
        </form>

        <p className="text-center text-xs text-slate-500 dark:text-slate-400">
          New to NETPrep?{' '}
          <Link
            to="/register"
            className="font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
          >
            Create your aspirant profile
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
