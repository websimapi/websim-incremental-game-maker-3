// Custom hook for making an element draggable and resizable
const useDraggableAndResizable = (
    elementRef, // Ref to the draggable/resizable element
    { id }, // Component's identifier (x, y, width, height are read directly from elementRef during interaction)
    onDragEnd, // Callback for when dragging stops: (id, newX, newY) => void
    onResizeEnd, // Callback for when resizing stops: (id, newWidth, newHeight) => void
    parentRef, // Ref to the container element for boundary checks
    minWidth = 50, // Minimum width
    minHeight = 50 // Minimum height
) => {
    const [isDraggingInternal, setIsDraggingInternal] = React.useState(false); // Renamed to avoid conflict if hook user also has 'isDragging'
    const [isResizingInternal, setIsResizingInternal] = React.useState(false); // Renamed
    const [resizeHandleType, setResizeHandleType] = React.useState(null);
    const dragOffset = React.useRef({ x: 0, y: 0 });
    const initialSize = React.useRef({ width: 0, height: 0 }); // Store initial size for resize calculation
    const initialPosition = React.useRef({ x: 0, y: 0 }); // Store initial position for resize calculation (especially top/left handles)

    const handleMouseMove = React.useCallback((e) => {
        if (!elementRef.current || !parentRef.current) return;

        const parentRect = parentRef.current.getBoundingClientRect();
        const currentElement = elementRef.current;
        const currentRect = currentElement.getBoundingClientRect();

        if (isDraggingInternal) {
            if (!currentElement.classList.contains('is-dragging')) {
                currentElement.classList.add('is-dragging');
            }

            let newX = e.clientX - parentRect.left - dragOffset.current.x;
            let newY = e.clientY - parentRect.top - dragOffset.current.y;

            const currentWidth = currentElement.offsetWidth;
            const currentHeight = currentElement.offsetHeight;

            newX = Math.max(0, Math.min(newX, parentRect.width - currentWidth));
            newY = Math.max(0, Math.min(newY, parentRect.height - currentHeight));

            currentElement.style.left = `${newX}px`;
            currentElement.style.top = `${newY}px`;
        } else if (isResizingInternal && resizeHandleType) {
            const currentX = initialPosition.current.x;
            const currentY = initialPosition.current.y;
            const currentWidth = initialSize.current.width;
            const currentHeight = initialSize.current.height;

            let newWidthVal = currentWidth;
            let newHeightVal = currentHeight;
            let newX = currentX;
            let newY = currentY;

            const deltaX = e.clientX - (parentRect.left + currentRect.left - (currentRect.left - currentX));
            const deltaY = e.clientY - (parentRect.top + currentRect.top - (currentRect.top - currentY));

            if (resizeHandleType === 'bottom-right') {
                newWidthVal = Math.max(minWidth, e.clientX - parentRect.left - currentX);
                newHeightVal = Math.max(minHeight, e.clientY - parentRect.top - currentY);

                const maxPossibleWidth = parentRect.width - currentX;
                const maxPossibleHeight = parentRect.height - currentY;
                newWidthVal = Math.min(newWidthVal, maxPossibleWidth);
                newHeightVal = Math.min(newHeightVal, maxPossibleHeight);
            } else if (resizeHandleType === 'top-left') {
                const dx = initialPosition.current.x - (e.clientX - parentRect.left);
                const dy = initialPosition.current.y - (e.clientY - parentRect.top);

                newWidthVal = Math.max(minWidth, currentWidth + dx);
                newHeightVal = Math.max(minHeight, currentHeight + dy);

                newX = initialPosition.current.x + dx;
                newY = initialPosition.current.y + dy;
            }

            currentElement.style.width = `${newWidthVal}px`;
            currentElement.style.height = `${newHeightVal}px`;
            currentElement.style.left = `${newX}px`;
            currentElement.style.top = `${newY}px`;
        }
    }, [isDraggingInternal, isResizingInternal, elementRef, parentRef, dragOffset, minWidth, minHeight, resizeHandleType, initialSize, initialPosition]);

    const handleMouseUp = React.useCallback(() => {
        if (elementRef.current && elementRef.current.classList.contains('is-dragging')) {
            elementRef.current.classList.remove('is-dragging');
        }

        if (isDraggingInternal) {
            setIsDraggingInternal(false);
            if (elementRef.current) {
                const finalX = parseFloat(elementRef.current.style.left);
                const finalY = parseFloat(elementRef.current.style.top);
                onDragEnd(id, finalX, finalY);
            }
        }
        if (isResizingInternal) {
            setIsResizingInternal(false);
            setResizeHandleType(null);
            if (elementRef.current) {
                const finalWidth = parseFloat(elementRef.current.style.width);
                const finalHeight = parseFloat(elementRef.current.style.height);
                onResizeEnd(id, finalWidth, finalHeight);
            }
        }

        document.removeEventListener('mousemove', handleMouseMove);
        document.removeEventListener('mouseup', handleMouseUp);
    }, [isDraggingInternal, isResizingInternal, elementRef, onDragEnd, onResizeEnd, id, handleMouseMove, resizeHandleType]);

    const handleMouseDown = React.useCallback((e) => {
        if (!elementRef.current) return;

        const targetClassList = e.target.classList;

        if (targetClassList.contains('resize-handle')) {
            setIsResizingInternal(true);
            if (targetClassList.contains('bottom-right')) setResizeHandleType('bottom-right');
            else if (targetClassList.contains('top-left')) setResizeHandleType('top-left');

            const rect = elementRef.current.getBoundingClientRect();
            initialSize.current = {
                width: rect.width,
                height: rect.height,
            };
            initialPosition.current = {
                x: rect.left,
                y: rect.top,
            };

            document.addEventListener('mousemove', handleMouseMove);
            document.addEventListener('mouseup', handleMouseUp);
            e.stopPropagation();
        } else if (e.button === 0) {
            setIsDraggingInternal(true);
            const rect = elementRef.current.getBoundingClientRect();
            dragOffset.current = {
                x: e.clientX - rect.left,
                y: e.clientY - rect.top,
            };

            document.addEventListener('mousemove', handleMouseMove);
            document.addEventListener('mouseup', handleMouseUp);
        }
    }, [elementRef, parentRef, handleMouseMove, handleMouseUp]);

    React.useEffect(() => {
        const el = elementRef.current;
        if (el) {
            el.addEventListener('mousedown', handleMouseDown);

            return () => {
                el.removeEventListener('mousedown', handleMouseDown);
                document.removeEventListener('mousemove', handleMouseMove);
                document.removeEventListener('mouseup', handleMouseUp);
            };
        }

        return () => {
            document.removeEventListener('mousemove', handleMouseMove);
            document.removeEventListener('mouseup', handleMouseUp);
        };
    }, [elementRef, handleMouseDown, handleMouseMove, handleMouseUp]);

    return { isDragging: isDraggingInternal, isResizing: isResizingInternal };
};

const RenderResizeHandles = ({ isDragging, isResizing }) => {
    if (isDragging || isResizing) return null;

    return (
        <>
            <div className="resize-handle bottom-right"></div>
            <div className="resize-handle top-left"></div>
            {/* Example for other handles if you implement them:
            <div className="resize-handle top-right"></div>
            <div className="resize-handle bottom-left"></div>
            <div className="resize-handle top"></div>
            <div className="resize-handle bottom"></div>
            <div className="resize-handle left"></div>
            <div className="resize-handle right"></div>
            */}
        </>
    );
};