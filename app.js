const room = new WebsimSocket({
    schema: {
        project: {
            id: "uuid",
            title: "text",
            description: "text",
            status: "text", // e.g., 'draft', 'published'
            game_data: "jsonb" // Store components and game logic here
        },
        // You might add other collections later, e.g., for game state, leaderboards, etc.
        // game_state: {
        //     id: "uuid", // This could be user_id if storing per-user state
        //     project_id: "uuid", // Link to the project
        //     score: "integer",
        //     // ... other state data
        // }
    }
});

const App = () => {
    const [currentUser, setCurrentUser] = React.useState(null);
    const [projects, setProjects] = React.useState([]);
    const [showCreateModal, setShowCreateModal] = React.useState(false);
    const [showEditModal, setShowEditModal] = React.useState(false);
    const [editingProject, setEditingProject] = React.useState(null);
    const [currentProject, setCurrentProject] = React.useState(null);
    const [loading, setLoading] = React.useState(true); // Unified loading state

    // Load current user
    React.useEffect(() => {
        const loadUser = async () => {
            try {
                const user = await window.websim.getCurrentUser();
                setCurrentUser(user);
                // If no user is found, project loading effect will handle setLoading(false)
            } catch (error) {
                console.error('Error loading user:', error);
                setCurrentUser(null); // Ensure currentUser is null on error
                setLoading(false); // Stop loading if user fetch fails (e.g., not logged in)
            }
        };
        loadUser();
    }, []);

    // Fetch projects and subscribe to updates when currentUser is available
    React.useEffect(() => {
        if (!currentUser) {
            setProjects([]); // Clear projects if no user
            // If loading was true because user was being fetched, and user is null,
            // setLoading(false) might have already been called by user effect's error handler.
            // Or, if user fetch was successful but resulted in null (e.g. API returns null for logged out),
            // then we ensure loading is false here.
            if (loading) setLoading(false);
            return;
        }

        // User is available, start loading projects
        setLoading(true);
        const projectFilter = { username: currentUser.username };
        console.log("Setting up project subscription for user:", currentUser.username);

        let unsubscribe;
        const fetchDataAndSubscribe = async () => {
            try {
                // Initial fetch
                const initialProjects = await room.collection('project').filter(projectFilter).getList();
                console.log("Initial projects fetched:", initialProjects);
                setProjects(initialProjects.slice().reverse()); // Newest first
                setLoading(false);

                // Then subscribe for updates
                unsubscribe = room.collection('project').filter(projectFilter).subscribe((updatedProjects) => {
                    console.log("Projects updated via subscription:", updatedProjects);
                    setProjects(updatedProjects.slice().reverse()); // Newest first
                });
            } catch (error) {
                console.error("Error fetching or subscribing to projects:", error);
                setLoading(false);
                setProjects([]); // Clear projects on error
            }
        };

        fetchDataAndSubscribe();

        return () => {
            if (unsubscribe) {
                console.log("Unsubscribing from projects for user:", currentUser.username);
                unsubscribe();
            }
        };
    }, [currentUser]); // Re-run this effect if currentUser changes


    const handleCreateProject = async (projectData) => {
        if (!currentUser) {
            console.error("Cannot create project: User not logged in.");
            alert("Please log in to create projects.");
            return;
        }

        try {
            const newProject = await room.collection('project').upsert({
                title: projectData.title,
                description: projectData.description,
                status: 'draft',
                game_data: {
                    version: '1.0',
                    components: []
                }
            });

            console.log("Project created:", newProject);
            setShowCreateModal(false);
            // No need to manually add to projects state, subscription will handle it
        } catch (error) {
            console.error('Error creating project:', error);
            alert('Failed to create project.');
        }
    };

    const handleEditProject = async (projectData) => {
        if (!editingProject) return;

        if (!currentUser || editingProject.user_id !== currentUser.id) {
            console.error("Cannot edit project: User is not the owner.");
            alert("You can only edit your own projects.");
            return;
        }

        try {
            await room.collection('project').upsert({
                id: editingProject.id,
                title: projectData.title,
                description: projectData.description,
            });

            console.log("Project updated (metadata):", editingProject.id);
            setShowEditModal(false);
            setEditingProject(null);
            // Subscription will update the list
        } catch (error) {
            console.error('Error updating project metadata:', error);
            alert('Failed to update project metadata.');
        }
    };

    const handleDeleteProject = async (projectId) => {
        if (!confirm('Are you sure you want to delete this project? This action cannot be undone.')) {
            return;
        }

        const projectToDelete = projects.find(p => p.id === projectId);
         if (!currentUser || (projectToDelete && projectToDelete.user_id !== currentUser.id)) {
             console.error("Cannot delete project: User is not the owner.");
            alert("You can only delete your own projects.");
             return;
         }

        try {
            await room.collection('project').delete(projectId);
            console.log("Project deleted:", projectId);

            if (currentProject && currentProject.id === projectId) {
                setCurrentProject(null);
            }
             localStorage.removeItem(`project_backup_${projectId}`);
             // Subscription will update the list
        } catch (error) {
            console.error('Error deleting project:', error);
            if (error.message.includes('Failed')) { 
                 alert('Failed to delete project. You can only delete your own projects.');
             } else {
                 alert('Failed to delete project. Please try again.');
             }
        }
    };

    const handlePublishProject = async (projectId) => {
        alert('Publishing functionality coming soon!');
    };

    const openEditModal = (project) => {
        setEditingProject(project);
        setShowEditModal(true);
    };

    const openProject = (project) => {
        // Find the latest version of the project from the state, in case it was updated
        // while the dashboard was visible.
        const projectToOpen = projects.find(p => p.id === project.id) || project;
        setCurrentProject(projectToOpen);
    };

    const backToDashboard = () => {
        setCurrentProject(null);
        // No explicit refetch needed, subscription should keep `projects` state fresh.
    };

    if (loading) {
        return (
            <div className="app">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', fontSize: '1.2rem', color: 'white' }}>
                    Loading user and projects...
                </div>
            </div>
        );
    }

    if (!currentUser && !loading) { // loading is false here
        return (
            <div className="app">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', fontSize: '1.2rem', color: 'white' }}>
                    Please log in to Websim to use the Incremental Game Maker.
                </div>
            </div>
        );
    }

    if (currentProject && currentUser) {
        // Ensure the project data passed to editor is the most up-to-date from 'projects' state
        // This is important if the project was updated while user was on dashboard
        const projectForEditor = projects.find(p => p.id === currentProject.id) || currentProject;
        return <ProjectEditor project={projectForEditor} onBack={backToDashboard} currentUser={currentUser} room={room} />;
    }

    if (currentUser && !currentProject) {
        return (
            <div className="app">
                <Header user={currentUser} />
                <main className="main-content">
                    <div className="projects-dashboard">
                        <div className="dashboard-header">
                            <h1 className="dashboard-title">My Projects</h1>
                            <button
                                className="btn btn-primary"
                                onClick={() => setShowCreateModal(true)}
                            >
                                + New Project
                            </button>
                        </div>

                        {projects.length === 0 ? (
                            <EmptyState onCreateProject={() => setShowCreateModal(true)} />
                        ) : (
                            <div className="projects-grid">
                                {projects.map(project => (
                                    <ProjectCard
                                        key={project.id}
                                        project={project}
                                        onOpen={() => openProject(project)}
                                        onEdit={() => openEditModal(project)}
                                        onDelete={() => handleDeleteProject(project.id)}
                                        onPublish={() => handlePublishProject(project.id)}
                                        currentUser={currentUser}
                                    />
                                ))}
                            </div>
                        )}
                    </div>
                </main>

                {showCreateModal && (
                    <ProjectModal
                        title="Create New Project"
                        onClose={() => setShowCreateModal(false)}
                        onSubmit={handleCreateProject}
                    />
                )}

                {showEditModal && editingProject && (
                    <ProjectModal
                        title="Edit Project"
                        initialData={editingProject}
                        onClose={() => {
                            setShowEditModal(false);
                            setEditingProject(null);
                        }}
                        onSubmit={handleEditProject}
                    />
                )}
            </div>
        );
    }
    // Fallback for any unhandled state, though above conditions should cover all.
    return null; 
};

// --- ProjectEditor Component ---
const ProjectEditor = ({ project, onBack, currentUser, room }) => {
    const [isSidebarMinimized, setIsSidebarMinimized] = React.useState(false);
    const [openCategories, setOpenCategories] = React.useState({
        values: true,
        generators: true,
    });
    const [components, setComponents] = React.useState([]); // Initialize as empty, will be set by effect
    const [editingComponentId, setEditingComponentId] = React.useState(null);
    const [contextMenuPosition, setContextMenuPosition] = React.useState({ x: 0, y: 0 });
    const [isDraggingItem, setIsDraggingItem] = React.useState(false);
    const [isSaving, setIsSaving] = React.useState(false);
    const [currentProjectTitle, setCurrentProjectTitle] = React.useState(project.title); // For editor header display

    const editorRef = React.useRef(null);

    React.useEffect(() => {
        console.log("ProjectEditor: project prop updated. ID:", project.id, "Title:", project.title);
        setComponents(project.game_data?.components || []);
        setCurrentProjectTitle(project.title); // Update title if project prop changes
    }, [project]);


    const toggleSidebar = () => setIsSidebarMinimized(!isSidebarMinimized);
    const toggleCategory = (category) => setOpenCategories(prev => ({ ...prev, [category]: !prev[category] }));

    const categories = [
        { key: 'values', name: 'Values', items: ['Number'] },
        { key: 'generators', name: 'Generators', items: [{ type: 'clicker', label: 'Clicker Button' }] },
    ];

    const handleDragStart = (e, itemType) => {
        e.dataTransfer.setData('componentType', itemType);
        setIsDraggingItem(true);
    };
    const handleDragEnd = () => setIsDraggingItem(false);
    const handleDragOver = (e) => e.preventDefault();
    const handleDragLeave = () => {};

    const handleDrop = (e) => {
        e.preventDefault();
        setIsDraggingItem(false);
        const componentType = e.dataTransfer.getData('componentType');
        if (!componentType || !editorRef.current) return;

        const editorRect = editorRef.current.getBoundingClientRect();
        const dropX = e.clientX - editorRect.left;
        const dropY = e.clientY - editorRect.top;
        const newComponentId = `comp-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

        let initialWidth = 100, initialHeight = 50;
        if (componentType === 'Number') { initialWidth = 120; initialHeight = 60; }
        else if (componentType === 'clicker') { initialWidth = 100; initialHeight = 100; }

        const newComponent = {
            id: newComponentId, type: componentType,
            x: dropX - initialWidth / 2, y: dropY - initialHeight / 2,
            width: initialWidth, height: initialHeight,
            props: {
                ...(componentType === 'clicker' && { text: 'Click Me!', imageUrl: null }),
                ...(componentType === 'Number' && { name: 'Value', value: 0 }),
            }
        };
        console.log("Dropping new component:", newComponent);
        setComponents(prev => [...prev, newComponent]);
    };

    const handleComponentClick = (componentId, event) => {
         const componentElement = event.target.closest('.component');
         if (componentElement && (componentElement.classList.contains('is-dragging') || componentElement.classList.contains('is-resizing'))) {
            console.log(`Component ${componentId}: Click ignored during dragging/resizing.`);
            return;
        }

        console.log(`Component ${componentId}: Click detected. Current editing ID: ${editingComponentId}`);
        if (editingComponentId === componentId) {
            console.log("Component clicked again, closing context menu.");
            setEditingComponentId(null);
        } else {
            console.log("Component clicked, opening context menu.");
            setEditingComponentId(componentId);
            setContextMenuPosition({ x: event.clientX, y: event.clientY });
        }
        event.stopPropagation();
    };

    const handleEditorClick = (e) => {
        if (editingComponentId && !e.target.closest('.context-menu')) {
            console.log("Editor background clicked, closing context menu.");
            setEditingComponentId(null);
        }
    };

    const handleUpdateComponent = (updatedComponent) => {
        console.log("Updating component state:", updatedComponent);
        setComponents(prev => prev.map(c => c.id === updatedComponent.id ? updatedComponent : c));
    };

    const handleComponentDragEnd = (id, newX, newY) => {
        console.log(`Drag end for ${id}: x=${newX}, y=${newY}`);
        setComponents(prev => prev.map(c => c.id === id ? { ...c, x: newX, y: newY } : c));
        setEditingComponentId(null);
    };
    const handleComponentResizeEnd = (id, newWidth, newHeight) => {
         console.log(`Resize end for ${id}: width=${newWidth}, height=${newHeight}`);
        setComponents(prev => prev.map(c => c.id === id ? { ...c, width: newWidth, height: newHeight } : c));
         setEditingComponentId(null);
    };

    const handleSaveChanges = async () => {
        if (!currentUser || project.user_id !== currentUser.id) {
            alert("You can only save changes to your own projects."); return;
        }

        setIsSaving(true);
        console.log("Attempting to save project:", project.id);

        try {
            const backupKey = `project_backup_${project.id}`;
            try {
                localStorage.setItem(backupKey, JSON.stringify(components));
                console.log('Local storage backup created successfully.');
            } catch (lsError) {
                console.error('Failed to save local storage backup:', lsError);
                alert('Warning: Failed to save local storage backup. Database save will proceed.');
            }

            // The project object passed to ProjectEditor might be stale if App's state updated
            // but ProjectEditor didn't re-render with new prop yet.
            // However, title/description are usually edited via a modal in App,
            // so `project.title` and `project.description` here should be what was loaded initially for the editor.
            // If we want to allow editing title/description within ProjectEditor itself in future, this needs care.
            // For now, it uses the project prop's title/description.
            const updatePayload = {
                id: project.id,
                title: project.title, // This is the title when the project was opened
                description: project.description, // This is the description when the project was opened
                game_data: { version: '1.0', components: components }
            };

            if (!updatePayload.game_data) {
                 updatePayload.game_data = { version: '1.0', components: [] };
            }

            await room.collection('project').upsert(updatePayload);

            console.log('Project saved successfully to database.');
            alert('Project saved successfully!');
            // The subscription in App component will handle updating the project list
            // and thus the `project` prop for this editor if it's still open and re-rendered.

        } catch (error) {
            console.error('Error saving project:', error);
             if (error.message.includes('Failed to update record')) {
                alert('Failed to save project: You do not have permission to edit this project.');
             } else {
                alert('Failed to save project. Please try again.');
             }
        } finally {
            setIsSaving(false);
        }
    };

    const isContextMenuVisible = editingComponentId !== null;
    const editedComponent = isContextMenuVisible ? components.find(c => c.id === editingComponentId) : null;

    return (
        <div className={`project-editor ${isSidebarMinimized ? 'sidebar-minimized' : ''}`}>
            <header className="editor-header header">
                {/* Use currentProjectTitle which is updated via useEffect from project prop */}
                <div className="logo">{currentProjectTitle}</div>
                <div className="editor-actions">
                    {project.user_id === currentUser.id && (
                        <button className="btn btn-primary" onClick={handleSaveChanges} disabled={isSaving}>
                            {isSaving ? 'Saving...' : 'Save Changes'}
                        </button>
                    )}
                    <button className="btn btn-secondary" onClick={onBack}> Back to Dashboard</button>
                </div>
            </header>

            <aside className="editor-sidebar">
                <div className="sidebar-toggle" onClick={toggleSidebar}>
                     {isSidebarMinimized ? '▶️' : '◀️'}
                 </div>
                {!isSidebarMinimized && (
                    <div className="sidebar-content">
                        {categories.map(category => (
                            <div key={category.key} className="sidebar-category">
                                <div className="category-header" onClick={() => toggleCategory(category.key)}>
                                    <h4 className="category-title">{category.name}</h4>
                                     <span className="category-toggle">{openCategories[category.key] ? '▼' : '▶'}</span>
                                </div>
                                {openCategories[category.key] && (
                                    <div className="category-items">
                                        {category.items.map((item, index) => {
                                            const itemType = typeof item === 'object' ? item.type : item;
                                            const itemLabel = typeof item === 'object' ? item.label : item;
                                            return (
                                                <div key={index} className="category-item" draggable="true"
                                                    onDragStart={(e) => handleDragStart(e, itemType)}
                                                    onDragEnd={handleDragEnd}>
                                                    {itemLabel}
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                )}
            </aside>

            <main ref={editorRef} className="editor-main-content"
                onDragOver={handleDragOver} onDragLeave={handleDragLeave} onDrop={handleDrop} onClick={handleEditorClick}>
                {components.map(component => {
                    const commonProps = {
                        key: component.id,
                        component: component,
                        onClick: (e) => handleComponentClick(component.id, e),
                        onDragEnd: handleComponentDragEnd,
                        onResizeEnd: handleComponentResizeEnd,
                        parentRef: editorRef,
                        isBeingEdited: editingComponentId === component.id,
                    };
                    switch (component.type) {
                        case 'clicker':
                            return <ClickerButton {...commonProps} />;
                        case 'Number':
                            return <NumberDisplay {...commonProps} />;
                        default: return null;
                    }
                })}

                {isContextMenuVisible && editedComponent && (
                    <ContextMenu
                        component={editedComponent}
                        position={contextMenuPosition}
                        onUpdate={handleUpdateComponent}
                        onClose={() => setEditingComponentId(null)}
                    />
                )}

                {components.length === 0 && !isDraggingItem && (
                    <div className="placeholder">
                         <div className="placeholder-icon">✨</div>
                        <h2 className="placeholder-title">Drag components from the sidebar</h2>
                        <p className="placeholder-description">
                            Start building your game by dragging elements onto this area.
                        </p>
                    </div>
                )}
            </main>
        </div>
    );
};

// NOTE: Header, ProjectCard, ProjectModal, EmptyState components are defined below App
// but should ideally be in their separate files as per previous refactoring.
// However, Babel in index.html only transpiles the root script (app.js).
// Keeping them here allows them to be transpiled, although it makes app.js long.
// A proper build setup (like Vite/Webpack) would allow true module separation.

// Keeping the component definitions here for functionality due to Babel limitation
const Header = ({ user }) => {
    return (
        <header className="header">
            <div className="logo"> Incremental Game Maker</div>
            <div className="user-info">
                {user && user.username && (
                    <>
                        <img
                            src={`https://images.websim.com/avatar/${user.username}`}
                            alt={user.username}
                            className="avatar"
                        />
                        <a href={`https://websim.com/@${user.username}`} target="_blank" rel="noopener noreferrer">
                            <span className="username">@{user.username}</span>
                         </a>
                    </>
                )}
            </div>
        </header>
    );
};

const ProjectCard = ({ project, onOpen, onEdit, onDelete, onPublish, currentUser }) => {
    // Compare user IDs for ownership check as it's more robust than username
    const isOwner = currentUser && project.user_id === currentUser.id; // Use user_id

    return (
        <div className="project-card" onClick={onOpen}>
            <div className="project-card-header">
                <h3 className="project-title">{project.title}</h3>
                {isOwner && (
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
                 {/* The record automatically includes username */}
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


const ProjectModal = ({ title, initialData, onClose, onSubmit }) => {
    const [formData, setFormData] = React.useState({
        title: initialData?.title || '',
        description: initialData?.description || ''
    });

    const handleSubmit = (e) => {
        e.preventDefault();
        if (!formData.title.trim()) return;
        onSubmit(formData);
    };

    const handleChange = (field, value) => {
        setFormData(prev => ({ ...prev, [field]: value }));
    };

    return (
        <div className="modal-overlay" onClick={onClose}>
            <div className="modal" onClick={e => e.stopPropagation()}>
                <div className="modal-header">
                    <h2 className="modal-title">{title}</h2>
                    <button className="close-btn" onClick={onClose}>×</button>
                </div>

                <form onSubmit={handleSubmit}>
                    <div className="form-group">
                        <label className="form-label">Project Name *</label>
                        <input
                            type="text"
                            className="form-input"
                            value={formData.title}
                            onChange={e => handleChange('title', e.target.value)}
                            placeholder="Enter project name..."
                            required
                            autoFocus
                        />
                    </div>

                    <div className="form-group">
                        <label className="form-label">Description</label>
                        <textarea
                            className="form-textarea"
                            value={formData.description}
                            onChange={e => handleChange('description', e.target.value)}
                            placeholder="Describe your incremental game..."
                        />
                    </div>

                    <div className="modal-actions">
                        <button type="button" className="btn btn-secondary" onClick={onClose}>
                            Cancel
                        </button>
                        <button type="submit" className="btn btn-primary">
                            {initialData ? 'Update' : 'Create'} Project
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

const EmptyState = ({ onCreateProject }) => {
    return (
        <div className="empty-state">
            <div className="empty-state-icon"></div>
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

ReactDOM.render(<App />, document.getElementById('root'));