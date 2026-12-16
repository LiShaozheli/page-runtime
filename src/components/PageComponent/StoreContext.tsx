import { createContext, useContext, useReducer } from 'react';

const StoreContext = createContext(null);

const StoreDispatchContext = createContext(null);

export function StoreProvider({ children }) {
  const [store, dispatch] = useReducer(storeReducer, initialStore);

  return (
    <StoreContext.Provider value={store}>
      <StoreDispatchContext.Provider value={dispatch}>
        {children}
      </StoreDispatchContext.Provider>
    </StoreContext.Provider>
  );
}

export function useStore() {
  return useContext(StoreContext);
}

export function useStoreDispatch() {
  return useContext(StoreDispatchContext);
}

function storeReducer(store, action) {
  switch (action.type) {
    case 'added': {
      return { ...store, [action.key]: action.value };
    }
    case 'updated': {
      return { ...store, [action.key]: action.value };
    }
    case 'removed': {
      const newStore = { ...store };
      delete newStore[action.key];
      return newStore;
    }
    case 'reset': {
      return initialStore;
    }

    default: {
      throw Error('Unknown action: ' + action.type);
    }
  }
}

const initialStore = {};
