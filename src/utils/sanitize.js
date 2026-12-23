
// Keep response fields explicit so secrets such as
// passwordHash are never returned by accident.

export function publicUser(user) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,

    // Role-based access
    role: user.role ?? 'student',

    // Profile information
    phone: user.phone ?? '',
    profileImage: user.profileImage ?? '',
    bio: user.bio ?? '',
    preferredStudyTime: user.preferredStudyTime,

    // User preferences
    preferences: user.preferences,
    notifications: user.notifications,

    // Timestamps
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}
