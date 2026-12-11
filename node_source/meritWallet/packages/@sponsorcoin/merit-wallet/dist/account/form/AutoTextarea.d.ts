import React from 'react';
type AutoTextareaProps = Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, 'rows'>;
declare const AutoTextarea: React.ForwardRefExoticComponent<AutoTextareaProps & React.RefAttributes<HTMLTextAreaElement>>;
export default AutoTextarea;
