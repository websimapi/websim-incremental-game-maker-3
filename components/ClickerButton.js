const ClickerButton = ({ component, onClick, onDragEnd, onResizeEnd, parentRef, isBeingEdited }) => {
    const { id, x, y, width, height, props } = component;
    const elementRef = React.useRef(null);

    const { isDragging, isResizing } = useDraggableAndResizable(
        elementRef,
        { id }, 
        onDragEnd,
        onResizeEnd,
        parentRef,
        50,
        50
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
    }, [isBeingEdited, elementRef]); // Added elementRef as a dependency

    const handleClick = (e) => {
        // Check if the 'is-dragging' class is present, which is added by the hook
        // during a drag gesture but removed on mouseup.
        if (elementRef.current && elementRef.current.classList.contains('is-dragging')) {
            console.log(`ClickerButton ${id}: Click ignored due to dragging class.`);
            return;
        }
        console.log(`ClickerButton ${id}: Simple click detected. Calling onClick.`);
        onClick(e); // Call the parent's handler (handleComponentClick)
        e.stopPropagation(); // Stop propagation so the editor's background click handler doesn't run
    };

    return (
        <div
            ref={elementRef}
            className={`component clicker-button`}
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
                // Apply outline if being edited, but not during drag/resize handled by the hook
                // isBeingEdited is passed from the parent to indicate context menu is open
            }}
        >
            <RenderResizeHandles isDragging={isDragging} isResizing={isResizing} />

            {props.imageUrl ? (
                <img src={props.imageUrl} alt={props.text || 'Clicker'} className="component-image" />
            ) : (
                <span>{props.text || 'Click Me!'}</span>
            )}
        </div>
    );
};