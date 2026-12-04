interface UserAvatarProps {
  user?: { name?: string; avatarUrl?: string | null } | null;
  size?: number;
  fontSize?: string;
  className?: string;
}

const UserAvatar = ({
  user,
  size = 36,
  fontSize = '0.9rem',
  className = '',
}: UserAvatarProps) => {
  if (user?.avatarUrl) {
    return (
      <img
        src={`http://localhost:3000/uploads/${user.avatarUrl}`}
        alt={user.name || 'Avatar'}
        className={`rounded-circle object-fit-cover flex-shrink-0 ${className}`}
        style={{ width: `${size}px`, height: `${size}px` }}
      />
    );
  }

  return (
    <div
      className={`bg-primary text-white rounded-circle d-flex align-items-center justify-content-center flex-shrink-0 fw-bold ${className}`}
      style={{ width: `${size}px`, height: `${size}px`, fontSize }}
    >
      {user?.name?.charAt(0).toUpperCase() || 'U'}
    </div>
  );
};

export default UserAvatar;
