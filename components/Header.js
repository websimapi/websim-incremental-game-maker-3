const Header = ({ user }) => {
    return (
        <header className="header">
            <div className="logo">🎮 Incremental Game Maker</div>
            <div className="user-info">
                {user && user.username && (
                    <>
                        <img
                            src={`https://images.websim.com/avatar/${user.username}`}
                            alt={user.username}
                            className="avatar"
                        />
                         <a href={`https://websim.com/@${user.username}`} target="_blank" rel="noopener noreferrer" className="username-link">
                             <span className="username">@{user.username}</span>
                         </a>
                    </>
                )}
            </div>
        </header>
    );
};