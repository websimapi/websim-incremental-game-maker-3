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