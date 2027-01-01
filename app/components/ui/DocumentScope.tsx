"use client";
import {createContext,useContext} from 'react';
/** DOM-dependent widgets must respect an embedded preview's document. */
const Scope=createContext<Document|null>(null);
export const DocumentScope=Scope.Provider;
export const useDocumentScope=()=>useContext(Scope);
