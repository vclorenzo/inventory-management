'use client'

import Header from '@/components/layout/Header'
import ReactHookForm from '@/components/forms/ReactHookForm'
import SectionCard from '@/components/ui/SectionCard'
import { buildProfileDetailsFields } from '@/constants/ProfileForm'
import { useMe } from '@/hooks/useMe'
import { useProfile } from '@/hooks/useProfile'
import { useUpdateProfileMutation } from '@/state/internal/profileApi'
import { UserFormValues } from '@/types/pages/User'
import { CircularProgress } from '@mui/material'
import { useEffect, useMemo } from 'react'
import { useForm } from 'react-hook-form'

const Profile = () => {
	const [updateProfile, { isLoading: isUpdateLoading }] =
		useUpdateProfileMutation()
	const { me, isLoading: isMeLoading } = useMe()
	const userId = me?.data.userId

	const {
		profile,
		isLoading: isProfileLoading,
		error: hasProfileError,
	} = useProfile(userId ?? '')

	const form = useForm<UserFormValues>()
	const { reset } = form

	useEffect(() => {
		if (!profile) return
		reset({
			name: profile.name ?? '',
			email: profile.email ?? '',
			gender: (profile.gender as UserFormValues['gender']) ?? '',
			contactNumber: profile.contactNumber ?? '',
			birthday: profile.birthday ? profile.birthday.slice(0, 10) : '',
		})
	}, [profile, reset])

	const detailsFields = useMemo(() => buildProfileDetailsFields(), [])

	const onSubmitProfile = (data: UserFormValues) => {
		if (!userId) return
		const { email: _email, ...payload } = data
		updateProfile({ userId, ...payload })
	}

	if (isMeLoading || isProfileLoading || isUpdateLoading) {
		return (
			<div className="py-4">
				<CircularProgress />
			</div>
		)
	}

	if (hasProfileError) {
		return (
			<div className="py-4 text-center text-red-500">
				Failed to fetch profile
			</div>
		)
	}

	return (
		<div className="flex w-full flex-col items-center">
			<div className="flex w-full max-w-2xl flex-col gap-4">
				<Header name="Profile" />

				<SectionCard title="Profile Details">
					<ReactHookForm
						form={form}
						fields={detailsFields}
						onSubmit={onSubmitProfile}
						submitLabel="Save"
						isSubmitting={isUpdateLoading}
						className="flex flex-col gap-4"
					/>
				</SectionCard>
			</div>
		</div>
	)
}

export default Profile
