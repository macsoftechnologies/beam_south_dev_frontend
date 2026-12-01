import React, { createContext, useContext } from "react";

export const PublicViewContext = createContext({
  isPublicReadOnly: false,
  shareToken: null,
  prefetchedData: null,
});

export const usePublicView = () => useContext(PublicViewContext);
