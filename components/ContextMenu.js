const ContextMenu = ({ component, position, onUpdate, onClose }) => {
    if (!component || !component.props) { // Guard against null component or props
        return null;
    }
    
    const isClickerButton = component.type === 'clicker';
    const isNumberDisplay = component.type === 'Number';

    // Initial state setup
    const [text, setText] = React.useState(isClickerButton ? (component.props.text || '') : '');
    const [imageUrl, setImageUrl] = React.useState(isClickerButton ? (component.props.imageUrl || '') : '');
    const [name, setName] = React.useState(isNumberDisplay ? (component.props.name || 'Value') : '');
    // Add font state later if needed for NumberDisplay

    React.useEffect(() => {
        if (isClickerButton) {
            setText(component.props.text || '');
            setImageUrl(component.props.imageUrl || '');
        } else if (isNumberDisplay) {
            setName(component.props.name || 'Value');
        }
    }, [component, isClickerButton, isNumberDisplay]);


    const handleSave = () => {
        let updatedProps = { ...component.props };
        if (isClickerButton) {
            updatedProps.text = text;
            updatedProps.imageUrl = imageUrl;
        } else if (isNumberDisplay) {
            updatedProps.name = name;
        }

        onUpdate({
            ...component,
            props: updatedProps
        });
        // onClose(); // Optionally close after save
    };

     const handleFileUpload = async (event) => {
        const file = event.target.files[0];
        if (!file || !isClickerButton) return;

        try {
            const url = await websim.upload(file);
            setImageUrl(url); 
        } catch (error) {
            console.error('Error uploading image:', error);
            alert('Failed to upload image.');
        }
     };

    const handleMenuClick = (e) => {
        e.stopPropagation();
    };

    return (
        <div
            className="context-menu"
            style={{ left: position.x, top: position.y }}
            onClick={handleMenuClick}
        >
            <div className="menu-header">
                <h5>Edit {component.type}</h5>
                 <button className="close-btn small" onClick={onClose}>×</button> 
            </div>

            {isClickerButton && (
                <>
                    <div className="form-group">
                        <label className="form-label small">Button Text</label>
                        <input
                            type="text"
                            className="form-input"
                            value={text}
                            onChange={e => setText(e.target.value)}
                            placeholder="Enter text..."
                        />
                    </div>
                    <div className="form-group">
                        <label className="form-label small">Image URL (Optional)</label>
                         <input
                            type="text"
                            className="form-input"
                            value={imageUrl}
                            onChange={e => setImageUrl(e.target.value)}
                            placeholder="Enter image URL or upload"
                         />
                         <input id={`file-upload-${component.id}`} type="file" accept="image/*" onChange={handleFileUpload} className="file-upload-input"/>
                         <label htmlFor={`file-upload-${component.id}`} className="btn btn-secondary file-upload-label small" style={{width: '100%', textAlign: 'center', marginTop: '0.5rem'}}>
                            Upload Image
                         </label>
                          {imageUrl && (
                             <div className="image-preview-container">
                                 <img src={imageUrl} alt="Preview" className="image-preview"/>
                                 <button className="remove-image-btn small" onClick={() => setImageUrl('')}>
                                    Remove Image
                                 </button>
                             </div>
                          )}
                     </div>
                </>
            )}

            {isNumberDisplay && (
                 <div className="form-group">
                    <label className="form-label small">Display Name</label>
                    <input
                        type="text"
                        className="form-input"
                        value={name}
                        onChange={e => setName(e.target.value)}
                        placeholder="Enter display name..."
                    />
                </div>
                // Add font options here later
            )}


             <div className="menu-actions">
                 <button className="btn btn-primary small" onClick={handleSave}>
                     Apply
                 </button>
                 <button className="btn btn-secondary small" onClick={onClose}>
                    Close
                </button>
             </div>
        </div>
    );
};