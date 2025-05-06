import React, { useState, useEffect } from 'react';
import Editor from '@monaco-editor/react';

export default ({ value, onChange, ...props }) => {
  const [editorValue, setEditorValue] = useState(value);

  useEffect(() => {
    setEditorValue(value);
  }, [value]);

  const handleChange = (newValue) => {
    setEditorValue(newValue);
    onChange?.(newValue);
  };

  return (
    <Editor
      value={editorValue}
      onChange={handleChange}
      options={{
        minimap: { enabled: false },
        scrollBeyondLastLine: false,
        automaticLayout: true,
        lineNumbers: 'off',
        glyphMargin: false,
        folding: false,
        lineDecorationsWidth: 0,
        lineNumbersMinChars: 0,
      }}
      {...props}
    />
  );
};
