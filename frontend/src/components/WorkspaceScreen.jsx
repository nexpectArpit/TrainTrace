import React from "react";
import { AnimatePresence, motion } from "framer-motion";
import Investigations from "../screens/Investigations";
import Training from "../screens/Training";
import Compare from "../screens/Compare";
import Audits from "../screens/Audits";
import Decisions from "../screens/Decisions";
import History from "../screens/History";
import Registry from "../screens/Registry";
import Inference from "../screens/Inference";
import Search from "../screens/Search";
import WorkflowNavigation from "./WorkflowNavigation";

const screens = {
  Investigations,
  Training,
  Compare,
  Audits,
  Decisions,
  History,
  Registry,
  Inference,
  Search,
};

export default function WorkspaceScreen({ workspace }) {
  const Screen = screens[workspace.tab];
  return Screen ? (
    <>
      <AnimatePresence mode="wait">
        <motion.div
          key={workspace.tab}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
        >
          <Screen workspace={workspace} />
        </motion.div>
      </AnimatePresence>
      <WorkflowNavigation workspace={workspace} />
    </>
  ) : null;
}
