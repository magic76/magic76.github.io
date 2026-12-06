import {Navigate} from "react-router-dom";

// Preserve old bookmarks without exposing a free chart library.
export function FortuneHistoryPage(){return <Navigate to="/fortune/purchases" replace/>}
