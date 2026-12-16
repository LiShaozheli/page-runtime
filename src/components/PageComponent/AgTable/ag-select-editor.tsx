import type { ICellEditorParams } from 'ag-grid-community';
import type { SelectProps } from 'antd';
import { Select, Spin } from 'antd';
import { forwardRef, useImperativeHandle, useRef, useState } from 'react';
import type { requestType } from '../QuickRequest';
import { quickRquest } from '../QuickRequest';

type SelectEditorRef = Record<string, any>;
type SelectEditorProps = ICellEditorParams & {
  controlProps: SelectProps<any> & {
    optionRequest: requestType<SelectProps['options']>;
  };
};

const AgSelectEditor = forwardRef<SelectEditorRef, SelectEditorProps>(
  (props, ref) => {
    const { controlProps } = props;
    const [value, setValue] = useState(props.value);
    const [options, setOptions] = useState(controlProps.options);
    const [loading, setLoading] = useState(false);
    const valueRef = useRef(props.value);

    useImperativeHandle(ref, () => ({
      getValue: () => valueRef.current,
    }));

    const handleChange = (val: any, option: any) => {
      valueRef.current = val;
      setValue(val);
      if (typeof props.controlProps?.onChange === 'function') {
        props.controlProps.onChange(val, option);
      }
      if (props.controlProps.mode !== 'multiple') {
        props.stopEditing();
      }
    };

    const getOptions = async (keyWords = '') => {
      if (controlProps?.optionRequest) {
        setLoading(true);
        const data = await quickRquest<SelectProps['options']>(
          controlProps.optionRequest,
          {
            keyWords,
          },
          props,
        );
        setOptions(data);
        setLoading(false);
      }
    };

    return (
      <Select
        size="small"
        style={{ width: '100%' }}
        variant="outlined"
        defaultOpen
        autoFocus
        allowClear
        maxTagCount={0}
        {...controlProps}
        loading={loading}
        options={options}
        value={value}
        onChange={handleChange}
        onSearch={getOptions}
        onFocus={() => getOptions()}
        popupRender={
          loading
            ? () => (
                <div style={{ padding: '4px 12px' }}>
                  <Spin size="small" />
                </div>
              )
            : undefined
        }
      />
    );
  },
);

AgSelectEditor.displayName = 'ag-select-editor';
export default AgSelectEditor;
