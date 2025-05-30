const room = new WebsimSocket();

const App = () => {
    const [currentUser, setCurrentUser] = React.useState(null);
    const [projects, setProjects] = React.useState([]);
    const [showCreateModal, setShowCreateModal] = React.useState(false);
    const [showEditModal, setShowEditModal] = React.useState(false);
    const [editingProject, setEditingProject] = React.useState(null);
    const [currentProject, setCurrentProject] = React.useState(null);
    const [loading, setLoading] = React.useState(true);

    // Load current user
    React.useEffect(() => {
        const loadUser = async () => {
            try {
                const user = await window.websim.getCurrentUser();
                setCurrentUser(user);
            } catch (error) {
                console.error('Error loading user:', error);
                // If user is not found, setLoading(false) will be handled by the projects effect below
            }
        };
        loadUser();
    }, []);

    // Subscribe to projects changes for the current user
    // Use React.useMemo for the filter object to prevent unnecessary re-renders/re-subscriptions
    const projectFilter = React.useMemo(() => 
         currentUser ? { username: currentUser.username } : null
    , [currentUser]);

    const projectsList = React.useSyncExternalStore(
        React.useCallback((callback) => {
            if (projectFilter) { 
                // Subscribe to only projects created by the current user
                return room.collection('project').filter(projectFilter).subscribe(callback);
            }
            // If no user or filter, return a dummy unsubscribe function
            return () => {}; 
        }, [projectFilter]),
        React.useCallback(() => {
            if (projectFilter) { 
                 // Get only projects created by the current user
                return room.collection('project').filter(projectFilter).getList();
            }
            return []; 
        }, [projectFilter])
    );

    // Update projects state when projectsList changes or currentUser changes
    React.useEffect(() => {
        // projectsList is already filtered by currentUser.username in the useSyncExternalStore hook
        // Just reverse it to show newest first on the dashboard
        setProjects(projectsList.slice().reverse());
        // Once projects are loaded (or confirmed empty) for the user, stop loading
        if (loading) {
           setLoading(false); 
        }
    }, [projectsList, currentUser, loading]);


    const handleCreateProject = async (projectData) => {
        if (!currentUser) {
            console.error("Cannot create project: User not logged in.");
            // Optionally show an alert
            return;
        }

        try {
            // The record creation automatically adds username and created_at
            await room.collection('project').create({
                title: projectData.title,
                description: projectData.description,
                status: 'draft', 
                game_data: { 
                    version: '1.0',
                    components: []
                }
            });

            setShowCreateModal(false);
        } catch (error) {
            console.error('Error creating project:', error);
            alert('Failed to create project.');
        }
    };

    const handleEditProject = async (projectData) => {
        if (!editingProject) return;

        // Permissions are enforced server-side, but a client-side check is good practice
        if (!currentUser || editingProject.username !== currentUser.username) {
            console.error("Cannot edit project: User is not the owner.");
            alert("You can only edit your own projects.");
            return;
        }

        try {
            const updateData = {
                title: projectData.title,
                description: projectData.description,
            };
            // Use update method with the project ID
            await room.collection('project').update(editingProject.id, updateData);

            setShowEditModal(false);
            setEditingProject(null);
        } catch (error) {
            console.error('Error updating project:', error);
            alert('Failed to update project.');
        }
    };

    const handleDeleteProject = async (projectId) => {
        if (!confirm('Are you sure you want to delete this project? This action cannot be undone.')) {
            return;
        }

        const projectToDelete = projects.find(p => p.id === projectId);
        if (!projectToDelete) {
            console.error("Project not found locally.");
            alert("Project not found."); // Or fetch again if needed
            return;
        }

        // Permissions are enforced server-side, but a client-side check is good practice
        if (!currentUser || projectToDelete.username !== currentUser.username) {
            console.error("Cannot delete project: User is not the owner.");
            alert("You can only delete your own projects.");
            return;
        }

        try {
            await room.collection('project').delete(projectId);
            // If the deleted project was the one open, close the editor
            if (currentProject && currentProject.id === projectId) {
                setCurrentProject(null);
            }
             // Also remove backup from local storage
             localStorage.removeItem(`project_backup_${projectId}`);
        } catch (error) {
            console.error('Error deleting project:', error);
            alert('Failed to delete project.');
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
                    Loading...
                </div>
            </div>
        );
    }

    // Show login message only if loading is finished and user is null
    if (!currentUser && !loading) {
        return (
            <div className="app">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', fontSize: '1.2rem', color: 'white' }}>
                    Please log in to use the Incremental Game Maker.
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
    
    // Fallback or initial state while loading/determining user status
    return null; 
};

// --- ProjectEditor Component ---
const ProjectEditor = ({ project, onBack, currentUser, room }) => {
    const [isSidebarMinimized, setIsSidebarMinimized] = React.useState(false);
    const [openCategories, setOpenCategories] = React.useState({
        values: true,
        generators: true,
    });
    const [components, setComponents] = React.useState(project.game_data?.components || []);
    const [editingComponentId, setEditingComponentId] = React.useState(null);
    const [contextMenuPosition, setContextMenuPosition] = React.useState({ x: 0, y: 0 });
    const [isDraggingItem, setIsDraggingItem] = React.useState(false);
     const [isSaving, setIsSaving] = React.useState(false); // State for save button loading indicator

    const editorRef = React.useRef(null); 

    // Load components when the project changes
    React.useEffect(() => {
        setComponents(project.game_data?.components || []);
         // Optional: Load backup from local storage on initial load if needed, 
         // but for now we prioritize database state.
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
                ...(componentType === 'Number' && { name: 'Value', value: 0 }),
            }
        };
        setComponents(prev => [...prev, newComponent]);
    };

    const handleComponentClick = (componentId, event) => {
         // Check if the event target or any ancestor is the component itself and has the dragging class
         const componentElement = event.target.closest('.component');
         if (componentElement && componentElement.classList.contains('is-dragging')) {
            console.log(`Component ${componentId}: Click ignored during dragging.`);
            return; // Ignore clicks that happen immediately after a drag
        }

        console.log(`Component ${componentId}: Click detected.`);
        // If already editing this component, close the context menu
        if (editingComponentId === componentId) {
            setEditingComponentId(null);
        } else {
            // Otherwise, open the context menu for this component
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
            setEditingComponentId(null);
        }
    };

    const handleUpdateComponent = (updatedComponent) => {
        setComponents(prev => prev.map(c => c.id === updatedComponent.id ? updatedComponent : c));
         // Do NOT save to database immediately here, only on "Save Changes" button click
    };

    const handleComponentDragEnd = (id, newX, newY) => {
        setComponents(prev => prev.map(c => c.id === id ? { ...c, x: newX, y: newY } : c));
        setEditingComponentId(null); // Close context menu after drag
    };
    const handleComponentResizeEnd = (id, newWidth, newHeight) => {
        setComponents(prev => prev.map(c => c.id === id ? { ...c, width: newWidth, height: newHeight } : c));
        setEditingComponentId(null); // Close context menu after resize
    };

    const handleSaveChanges = async () => {
        if (!currentUser || project.username !== currentUser.username) {
            alert("You can only save changes to your own projects."); return;
        }

        setIsSaving(true); // Indicate saving is in progress

        try {
            // 1. Create Local Storage Backup
            const backupKey = `project_backup_${project.id}`;
            try {
                localStorage.setItem(backupKey, JSON.stringify(components));
                console.log('Local storage backup created successfully.');
            } catch (lsError) {
                console.error('Failed to save local storage backup:', lsError);
                // Continue with database save even if backup fails, but warn user?
            }

            // 2. Update the project record in the database
            // The update method handles finding the record by ID and merging changes
            const updatePayload = {
                game_data: { version: '1.0', components: components }
                // We don't need to send title, description etc. unless they were edited here too
            };
            
            await room.collection('project').update(project.id, updatePayload);

            alert('Project saved successfully!');

        } catch (error) {
            console.error('Error saving project:', error);
            // Optional: Attempt to load from backup on error, though this is complex
            alert('Failed to save project. Please try again.');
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
                    {project.username === currentUser.username && (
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
                        onClick: handleComponentClick,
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
                        <a href={`https://websim.com/@${user.username}`} target="_blank" rel="noopener noreferrer" className="username-link">
                            <span className="username">@{user.username}</span>
                        </a>
                    </>
                )}
            </div>
        </header>
    );
};

const ProjectCard = ({ project, onOpen, onEdit, onDelete, onPublish, currentUser }) => {
    const isOwner = currentUser && project.username === currentUser.username;

    return (
        <div className="project-card" onClick={onOpen}>
            <div className="project-card-header">
                <h3 className="project-title">{project.title}</h3>
                {isOwner && ( 
                    <div className="project-actions" onClick={e => e.stopPropagation()}>
                        <button className="btn-icon" onClick={onEdit} title="Edit">
                            
                        </button>
                        <button className="btn-icon danger" onClick={onDelete} title="Delete">
                            
                        </button>
                    </div>
                )}
            </div>

            <p className="project-description">
                {project.description || 'No description provided'}
            </p>

            <div className="project-meta">
                {project.created_at && project.created_by && project.created_by.username && (
                    <span>
                        Created {new Date(project.created_at).toLocaleDateString()} by {' '}
                        <a href={`https://websim.com/@${project.created_by.username}`} target="_blank" rel="noopener noreferrer">
                            @{project.created_by.username}
                        </a>
                    </span>
                )}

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
        description: initialData?.description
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