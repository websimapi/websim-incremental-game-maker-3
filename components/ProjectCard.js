const ProjectCard = ({ project, onOpen, onEdit, onDelete, onPublish, currentUser }) => {
    // Make sure to use currentUser.username for comparison
    const isOwner = currentUser && project.username === currentUser.username;

    return (
        <div className="project-card" onClick={onOpen}>
            <div className="project-card-header">
                <h3 className="project-title">{project.title}</h3>
                {isOwner && ( // Only show actions for the owner
                    <div className="project-actions" onClick={e => e.stopPropagation()}>
                        <button className="btn-icon" onClick={onEdit} title="Edit">
                            ✏️
                        </button>
                        {/* Temporarily hide publish button */}
                        {/* <button className="btn-icon" onClick={onPublish} title="Publish">
                            🚀
                        </button> */}
                        <button className="btn-icon danger" onClick={onDelete} title="Delete">
                            🗑️
                        </button>
                    </div>
                )}
            </div>

            <p className="project-description">
                {project.description || 'No description provided'}
            </p>

            <div className="project-meta">
                 {/* Use project.username for the creator link as provided in the record */}
                 {project.created_at && project.username && ( 
                    <span>
                        Created {new Date(project.created_at).toLocaleDateString()} by {' '}
                         <a href={`https://websim.com/@${project.username}`} target="_blank" rel="noopener noreferrer">
                             @{project.username}
                        </a>
                    </span>
                 )}

                {/* Display status from project data */}
                {project.status && (
                    <span className={`project-status status-${project.status}`}>
                        {project.status}
                    </span>
                )}
            </div>
        </div>
    );
};