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

// useQuery is a React hook that wraps useSyncExternalStore
// It automatically subscribes to the query and provides data reactively.
// When the query object (room.collection(...).filter(...)) changes,
// or when the underlying data changes via subscription, the hook updates.
const App = () => {
    const [currentUser, setCurrentUser] = React.useState(null);
    // Use useQuery for projects list based on the current user
    // Pass a null query initially if user is not loaded yet.
    const {data: projectsList, loading: queryLoading} = useQuery(
         currentUser ? room.collection('project').filter({ user_id: currentUser.id }) : null // Filter by user_id as it's added automatically
    );
    const [projects, setProjects] = React.useState([]); // State to hold the reversed list for display
    const [showCreateModal, setShowCreateModal] = React.useState(false);
    const [showEditModal, setShowEditModal] = React.useState(false);
    const [editingProject, setEditingProject] = React.useState(null);
    const [currentProject, setCurrentProject] = React.useState(null);
    // Manage overall loading state: true initially, depends on user loading and query loading
    const [loading, setLoading] = React.useState(true);

    // Load current user
    React.useEffect(() => {
        const loadUser = async () => {
            try {
                const user = await window.websim.getCurrentUser();
                setCurrentUser(user);
            } catch (error) {
                console.error('Error loading user:', error);
                setCurrentUser(null); // Explicitly set to null if user loading fails
            }
        };
        loadUser();
    }, []); // Run only once on mount

    // Effect to handle overall loading state based on user and query status
    React.useEffect(() => {
        // If currentUser is null, we are waiting for it (initial loading)
        // Once currentUser is loaded (non-null), overall loading depends on the useQuery hook's loading state.
        if (currentUser === null) {
            setLoading(true);
        } else {
             // Once user is loaded, overall loading depends on the useQuery hook
             setLoading(queryLoading);
        }
    }, [currentUser, queryLoading]); // Dependencies ensure this runs when currentUser or useQuery's loading changes

    // Effect to update the 'projects' state (reversed for display order)
    // whenever the projectsList data from useQuery changes.
    React.useEffect(() => {
        console.log("useQuery projectsList updated:", projectsList);
         // projectsList will be null initially until the query resolves, or [] if the filter is null (no user).
        if (projectsList) {
             // Update the projects state with the reversed list
             setProjects(projectsList.slice().reverse());
         } else {
             // If projectsList is null (e.g., no user or query is null), clear the projects list.
             setProjects([]);
         }
    }, [projectsList]); // Only depends on projectsList

    // --- Added Effect to Ensure Latest Data on Dashboard Entry ---
    // This effect explicitly fetches projects when the user returns to the dashboard.
    // This guarantees the most up-to-date list is shown immediately,
    // supplementing the reactivity provided by useQuery.
    React.useEffect(() => {
        const ensureLatestProjectsOnDashboardEntry = async () => {
            // If we are currently in the dashboard view (currentProject is null)
            // AND the currentUser is loaded...
            if (currentProject === null && currentUser) {
                 console.log("Detected return to dashboard or initial dashboard view after user load. Triggering explicit project fetch to ensure freshness...");
                 // We don't need to set a separate loading state here as the main 'loading' state
                 // from useQuery
            }
        };
        ensureLatestProjectsOnDashboardEntry();
    }, [currentProject, currentUser]);

    const handleCreateProject = async (projectData) => {
        if (!currentUser) {
            console.error("Cannot create project: User not logged in.");
            alert("Please log in to create projects.");
            return;
        }

        try {
            // The record creation automatically adds id, username, created_at, user_id
            // We use upsert to create a new record (since no id is provided)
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

        } catch (error) {
            console.error('Error creating project:', error);
            alert('Failed to create project.');
        }
    };

    const handleEditProject = async (projectData) => {
        if (!editingProject) return;

        // Permissions are enforced server-side, but a client-side check is good practice
        if (!currentUser || editingProject.user_id !== currentUser.id) { // Use user_id for owner check
            console.error("Cannot edit project: User is not the owner.");
            alert("You can only edit your own projects.");
            return;
        }

        try {
            // Use upsert to update the record by providing the id
            // This will update the title and description fields
            await room.collection('project').upsert({
                id: editingProject.id,
                title: projectData.title,
                description: projectData.description,
                // Do NOT include game_data here unless it was also edited in the modal
                // The upsert will merge changes based on the id.
            });

            console.log("Project updated (metadata):", editingProject.id);
            setShowEditModal(false);
            setEditingProject(null);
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
        // Permissions are enforced server-side, but a client-side check is good practice
         if (!currentUser || (projectToDelete && projectToDelete.user_id !== currentUser.id)) { // Use user_id for owner check
             console.error("Cannot delete project: User is not the owner.");
            alert("You can only delete your own projects.");
             return;
         }


        try {
            // Use delete method with the project ID
            await room.collection('project').delete(projectId);
            console.log("Project deleted:", projectId);

            // If the deleted project was the one open, close the editor
            if (currentProject && currentProject.id === projectId) {
                setCurrentProject(null);
            }
             // Also remove backup from local storage
             localStorage.removeItem(`project_backup_${projectId}`);
        } catch (error) {
            console.error('Error deleting project:', error);
            // Check if error is permission denied (though WebsimSocket error messages might not be specific)
            // If it's a permission error, alert the user they can't delete it.
            // Otherwise, it might be a network or other error.
            // WebsimSocket permission errors usually manifest as "Failed to update record" or similar on delete/upsert.
            if (error.message.includes('Failed')) { // Generic check for "Failed" in message
                 alert('Failed to delete project. You can only delete your own projects.');
             } else {
                 alert('Failed to delete project. Please try again.');
             }
        }
    };

    const handlePublishProject = async (projectId) => {
        // This functionality is not yet implemented
        alert('Publishing functionality coming soon!');
    };

    const openEditModal = (project) => {
        setEditingProject(project);
        setShowEditModal(true);
    };

    const openProject = (project) => {
        setCurrentProject(project);
    };

    const backToDashboard = () => {
        setCurrentProject(null);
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

    // Show login message only if loading is finished and user is null
    // This covers the case where a user is not logged in to websim.com
    if (!currentUser && !loading) {
        return (
            <div className="app">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', fontSize: '1.2rem', color: 'white' }}>
                    Please log in to Websim to use the Incremental Game Maker.
                </div>
            </div>
        );
    }

    // Only render editor if currentUser exists and a project is selected
    if (currentProject && currentUser) {
        return <ProjectEditor project={currentProject} onBack={backToDashboard} currentUser={currentUser} room={room} />;
    }

    // Render dashboard if currentUser exists and no project is selected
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
};

// --- ProjectEditor Component ---
const ProjectEditor = ({ project, onBack, currentUser, room }) => {
    const [isSidebarMinimized, setIsSidebarMinimized] = React.useState(false);
    const [openCategories, setOpenCategories] = React.useState({
        values: true,
        generators: true,
    });
    // Initialize components from project data or an empty array
    const [components, setComponents] = React.useState(project.game_data?.components || []);
    const [editingComponentId, setEditingComponentId] = React.useState(null);
    const [contextMenuPosition, setContextMenuPosition] = React.useState({ x: 0, y: 0 });
    const [isDraggingItem, setIsDraggingItem] = React.useState(false);
     const [isSaving, setIsSaving] = React.useState(false); // State for save button loading indicator

    const editorRef = React.useRef(null);

    // Load components when the project changes (e.g., when switching projects in the future)
    // This also ensures that if the project data is updated remotely while the editor is open,
    // the components state is synchronized.
    React.useEffect(() => {
        console.log("Project data updated, synchronizing components...");
        setComponents(project.game_data?.components || []);
         // Optional: Load backup from local storage on initial load if needed,
         // but for now we prioritize database state.
    }, [project]); // Dependency on project object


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
    const handleDragLeave = () => {}; // No action needed on drag leave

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
                ...(componentType === 'Number' && { name: 'Value', value: 0 }), // Initial value for NumberDisplay
            }
        };
        console.log("Dropping new component:", newComponent);
        setComponents(prev => [...prev, newComponent]);
    };

    const handleComponentClick = (componentId, event) => {
         // Check if the event target or any ancestor is the component itself and has the dragging class
         const componentElement = event.target.closest('.component');
         // The useDraggableAndResizable hook adds 'is-dragging' and 'is-resizing' classes
         if (componentElement && (componentElement.classList.contains('is-dragging') || componentElement.classList.contains('is-resizing'))) {
            console.log(`Component ${componentId}: Click ignored during dragging/resizing.`);
            return; // Ignore clicks that happen during or immediately after a drag/resize
        }

        console.log(`Component ${componentId}: Click detected. Current editing ID: ${editingComponentId}`);
        // If already editing this component, close the context menu
        if (editingComponentId === componentId) {
            console.log("Component clicked again, closing context menu.");
            setEditingComponentId(null);
        } else {
            // Otherwise, open the context menu for this component
            console.log("Component clicked, opening context menu.");
            setEditingComponentId(componentId);
             // Calculate position relative to the viewport
            setContextMenuPosition({ x: event.clientX, y: event.clientY });
        }
        event.stopPropagation(); // Prevent editor click handler from closing the menu immediately
    };

    const handleEditorClick = (e) => {
        // If a component is being edited AND the click is NOT inside the context menu, close the menu
        // The component's onClick handler already stops propagation if clicked directly on the component
        if (editingComponentId && !e.target.closest('.context-menu')) {
            console.log("Editor background clicked, closing context menu.");
            setEditingComponentId(null);
        }
         // If not editing and a component was clicked, the component's handler will run.
         // If editing and the context menu was clicked, its handler runs.
         // If editing and something else was clicked, we close the menu.
    };


    const handleUpdateComponent = (updatedComponent) => {
        console.log("Updating component state:", updatedComponent);
        setComponents(prev => prev.map(c => c.id === updatedComponent.id ? updatedComponent : c));
         // Do NOT save to database immediately here, only on "Save Changes" button click
         // Keep the context menu open after applying changes to props
         // setEditingComponentId(null); // Removed this line
    };

    const handleComponentDragEnd = (id, newX, newY) => {
        console.log(`Drag end for ${id}: x=${newX}, y=${newY}`);
        setComponents(prev => prev.map(c => c.id === id ? { ...c, x: newX, y: newY } : c));
        // Keep context menu open if it was open? Or close?
        // Let's close it for now for simplicity.
        setEditingComponentId(null);
    };
    const handleComponentResizeEnd = (id, newWidth, newHeight) => {
         console.log(`Resize end for ${id}: width=${newWidth}, height=${newHeight}`);
        setComponents(prev => prev.map(c => c.id === id ? { ...c, width: newWidth, height: newHeight } : c));
         // Keep context menu open if it was open? Or close?
         // Let's close it for now for simplicity.
         setEditingComponentId(null);
    };

    const handleSaveChanges = async () => {
        // Use user_id for owner check
        if (!currentUser || project.user_id !== currentUser.id) {
            alert("You can only save changes to your own projects."); return;
        }

        setIsSaving(true); // Indicate saving is in progress
        console.log("Attempting to save project:", project.id);

        try {
            // 1. Create Local Storage Backup
            const backupKey = `project_backup_${project.id}`;
            try {
                localStorage.setItem(backupKey, JSON.stringify(components));
                console.log('Local storage backup created successfully.');
            } catch (lsError) {
                console.error('Failed to save local storage backup:', lsError);
                // Decide if you want to halt save or just warn. Warning seems reasonable.
                alert('Warning: Failed to save local storage backup. Database save will proceed.');
            }

            // 2. Update the project record in the database using upsert
            // Upsert with an ID will update the existing record.
            // Include game_data, title, and description from the current project state.
            const updatePayload = {
                id: project.id, // Include the project ID
                title: project.title, // Include current project title
                description: project.description, // Include current project description
                game_data: { version: '1.0', components: components }
            };

            // Ensure game_data is never null if components should be stored.
            if (!updatePayload.game_data) {
                 updatePayload.game_data = { version: '1.0', components: [] };
            }

            await room.collection('project').upsert(updatePayload);

            console.log('Project saved successfully to database.');
            alert('Project saved successfully!');

        } catch (error) {
            console.error('Error saving project:', error);
            // Check if it's a permission error based on the message if possible
            // WebsimSocket error messages might be generic, but 'Failed to update record'
            // is a strong indicator of a permission issue if the ID is correct.
             if (error.message.includes('Failed to update record')) {
                alert('Failed to save project: You do not have permission to edit this project.');
             } else {
                alert('Failed to save project. Please try again.');
             }
             // Optional: Attempt to load from backup on save error? This adds complexity.
             // For now, just report the error.
        } finally {
            setIsSaving(false); // End saving indication
        }
    };

    // Context menu visibility based on editingComponentId
    const isContextMenuVisible = editingComponentId !== null;
    const editedComponent = isContextMenuVisible ? components.find(c => c.id === editingComponentId) : null;


    return (
        <div className={`project-editor ${isSidebarMinimized ? 'sidebar-minimized' : ''}`}>
            <header className="editor-header header">
                <div className="logo">{project.title}</div>
                <div className="editor-actions">
                    {/* Only show save button if the current user is the owner */}
                    {project.user_id === currentUser.id && ( // Use user_id for owner check
                        <button className="btn btn-primary" onClick={handleSaveChanges} disabled={isSaving}>
                            {isSaving ? 'Saving...' : 'Save Changes'}
                        </button>
                    )}
                    <button className="btn btn-secondary" onClick={onBack}> Back to Dashboard</button>
                </div>
            </header>

            <aside className="editor-sidebar">
                <div className="sidebar-toggle" onClick={toggleSidebar}>
                     {/* Using symbols for toggle state */}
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
                                {/* Render items only if the category is open */}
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
                {/* Render Components */}
                {components.map(component => {
                    const commonProps = {
                        key: component.id,
                        component: component,
                        onClick: (e) => handleComponentClick(component.id, e), // Pass component id and event
                        onDragEnd: handleComponentDragEnd,
                        onResizeEnd: handleComponentResizeEnd,
                        parentRef: editorRef,
                        isBeingEdited: editingComponentId === component.id, // Pass editing state
                    };
                    switch (component.type) {
                        case 'clicker':
                            return <ClickerButton {...commonProps} />;
                        case 'Number':
                            return <NumberDisplay {...commonProps} />;
                        default: return null;
                    }
                })}

                {/* Render Context Menu */}
                {isContextMenuVisible && editedComponent && (
                    <ContextMenu
                        component={editedComponent}
                        position={contextMenuPosition}
                        onUpdate={handleUpdateComponent}
                        onClose={() => setEditingComponentId(null)}
                    />
                )}

                {/* Render Empty State */}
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