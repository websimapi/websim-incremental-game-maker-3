const NumberDisplay = ({ component, onClick, onDragEnd, onResizeEnd, parentRef, isBeingEdited }) => {
    const { id, x, y, width, height, props } = component;
    const elementRef = React.useRef(null);

    const { isDragging, isResizing } = useDraggableAndResizable(
        elementRef,
        { id }, 
        onDragEnd,
        onResizeEnd,
        parentRef,
        80, 
        40  
    );

    // Added dependency on isDragging and isResizing to conditionally apply outline
    React.useEffect(() => {
        const el = elementRef.current;
        if (el) {
            if (isBeingEdited) {
                el.style.outline = '2px solid #667eea'; // Highlight when being edited
                el.style.outlineOffset = '2px';
            } else {
                el.style.outline = 'none';
                el.style.outlineOffset = '0';
            }
        }
    }, [isBeingEdited, elementRef]);

    const handleClick = (e) => {
        // Check if the 'is-dragging' class is present, which is added by the hook
        // during a drag gesture but removed on mouseup.
        if (elementRef.current && elementRef.current.classList.contains('is-dragging')) {
            console.log(`NumberDisplay ${id}: Click ignored due to dragging class.`);
            return;
        }
        console.log(`NumberDisplay ${id}: Simple click detected. Calling onClick.`);
        onClick(e); 
        e.stopPropagation(); 
    };

    return (
        <div
            ref={elementRef}
            className={`component number-display`}
            onClick={handleClick} 
            draggable="false" 
            style={{
                left: `${x}px`,
                top: `${y}px`,
                width: `${width}px`,
                height: `${height}px`,
                position: 'absolute', 
                border: '1px dotted #ccc', 
                boxSizing: 'border-box', 
            }}
        >
            <RenderResizeHandles isDragging={isDragging} isResizing={isResizing} />

            <div className="component-name">{props.name || 'Value'}</div>
            <div className="component-value">{props.value !== undefined ? props.value : 0}</div>
        </div>
    );
};