import {readFortuneReport,advanceFortuneReport} from "../../../../server/koolo-fortune-reports.mjs";
export const onRequestGet=readFortuneReport;
export const onRequestPost=advanceFortuneReport;
