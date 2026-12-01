import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { KeyRound, Shield, UserCheck } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { FeedbackBanner, PageHeader } from '../components/ui/FeedbackBanner'

const profileSchema = z.object({
  full_name: z.string().min(2, 'Full name is required.'),
  phone: z.string().optional(),
  company_name: z.string().optional(),
})

const passwordSchema = z
  .object({
    password: z.string().min(6, 'New password must be at least 6 characters.'),
    confirmPassword: z.string().min(6, 'Please confirm your password.'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  })

export function ProfileSettingsPage() {
  const { profile, updateProfile, updatePassword } = useAuth()
  const [profileFeedback, setProfileFeedback] = useState(null)
  const [passwordFeedback, setPasswordFeedback] = useState(null)

  const profileForm = useForm({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      full_name: profile?.full_name || '',
      phone: profile?.phone || '',
      company_name: profile?.company_name || 'Sugam Construction',
    },
  })

  useEffect(() => {
    if (profile) {
      profileForm.reset({
        full_name: profile.full_name || '',
        phone: profile.phone || '',
        company_name: profile.company_name || 'Sugam Construction',
      })
    }
  }, [profile, profileForm])

  const passwordForm = useForm({
    resolver: zodResolver(passwordSchema),
    defaultValues: { password: '', confirmPassword: '' },
  })

  const onSaveProfile = async (values) => {
    setProfileFeedback(null)
    try {
      await updateProfile(values)
      setProfileFeedback({ type: 'success', message: 'Profile updated successfully.' })
    } catch (err) {
      setProfileFeedback({
        type: 'error',
        message: err.message || 'Failed to update profile.',
      })
    }
  }

  const onChangePassword = async (values) => {
    setPasswordFeedback(null)
    try {
      await updatePassword(values.password)
      passwordForm.reset()
      setPasswordFeedback({ type: 'success', message: 'Password changed successfully.' })
    } catch (err) {
      setPasswordFeedback({
        type: 'error',
        message: err.message || 'Failed to update password.',
      })
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={profile?.role === 'admin' ? 'Profile & Settings' : 'Account & Profile'}
        subtitle="Manage your personal details and account security."
      />

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Account Profile Form */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="mb-5 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#172B4D]/10 text-[#172B4D]">
                <UserCheck className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-[#172B4D]">Personal Information</h2>
                <p className="text-xs text-slate-500">Update your name and contact details</p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold capitalize text-amber-800 border border-amber-200">
              <Shield className="h-3 w-3" />
              {profile?.role}
            </span>
          </div>

          {profileFeedback && (
            <div className="mb-4">
              <FeedbackBanner
                type={profileFeedback.type}
                message={profileFeedback.message}
                onDismiss={() => setProfileFeedback(null)}
              />
            </div>
          )}

          <form onSubmit={profileForm.handleSubmit(onSaveProfile)} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">Email</label>
              <input
                type="email"
                value={profile?.email || ''}
                disabled
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-500"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">
                Full Name
              </label>
              <input
                type="text"
                {...profileForm.register('full_name')}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-[#172B4D] focus:ring-2 focus:ring-[#172B4D]/15"
              />
              {profileForm.formState.errors.full_name && (
                <p className="mt-1 text-xs text-rose-600">
                  {profileForm.formState.errors.full_name.message}
                </p>
              )}
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">
                Phone Number
              </label>
              <input
                type="tel"
                placeholder="+91 98765 43210"
                {...profileForm.register('phone')}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-[#172B4D] focus:ring-2 focus:ring-[#172B4D]/15"
              />
            </div>

            {profile?.role === 'admin' && (
              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">
                  Company Name
                </label>
                <input
                  type="text"
                  {...profileForm.register('company_name')}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-[#172B4D] focus:ring-2 focus:ring-[#172B4D]/15"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={profileForm.formState.isSubmitting}
              className="rounded-xl bg-[#172B4D] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#223C69] disabled:opacity-60"
            >
              {profileForm.formState.isSubmitting ? 'Saving...' : 'Save Changes'}
            </button>
          </form>
        </section>

        {/* Change Password Form */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="mb-5 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F59E0B]/15 text-[#D97706]">
              <KeyRound className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-[#172B4D]">Change Password</h2>
              <p className="text-xs text-slate-500">Use a strong password with at least 6 characters</p>
            </div>
          </div>

          {passwordFeedback && (
            <div className="mb-4">
              <FeedbackBanner
                type={passwordFeedback.type}
                message={passwordFeedback.message}
                onDismiss={() => setPasswordFeedback(null)}
              />
            </div>
          )}

          <form onSubmit={passwordForm.handleSubmit(onChangePassword)} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">
                New Password
              </label>
              <input
                type="password"
                placeholder="Enter new password"
                {...passwordForm.register('password')}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-[#172B4D] focus:ring-2 focus:ring-[#172B4D]/15"
              />
              {passwordForm.formState.errors.password && (
                <p className="mt-1 text-xs text-rose-600">
                  {passwordForm.formState.errors.password.message}
                </p>
              )}
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">
                Confirm New Password
              </label>
              <input
                type="password"
                placeholder="Re-enter new password"
                {...passwordForm.register('confirmPassword')}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-[#172B4D] focus:ring-2 focus:ring-[#172B4D]/15"
              />
              {passwordForm.formState.errors.confirmPassword && (
                <p className="mt-1 text-xs text-rose-600">
                  {passwordForm.formState.errors.confirmPassword.message}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={passwordForm.formState.isSubmitting}
              className="rounded-xl bg-[#F59E0B] px-5 py-2.5 text-sm font-semibold text-[#172B4D] transition hover:bg-[#D97706] disabled:opacity-60"
            >
              {passwordForm.formState.isSubmitting ? 'Updating...' : 'Update Password'}
            </button>
          </form>
        </section>
      </div>
    </div>
  )
}
