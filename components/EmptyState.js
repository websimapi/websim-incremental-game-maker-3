const EmptyState = ({ onCreateProject }) => {
    return (
        <div className="empty-state">
            <div className="empty-state-icon">🎮</div>
            <h3 className="empty-state-title">No projects yet</h3>
            <p className="empty-state-description">
                Create your first incremental game project to get started!
            </p>
            <button className="btn btn-primary" onClick={onCreateProject}>
                Create Your First Project
            </button>
        </div>
    );
};

