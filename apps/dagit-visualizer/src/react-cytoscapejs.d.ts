declare module 'react-cytoscapejs' {
  import { Component } from 'react';
  import cytoscape from 'cytoscape';

  interface CytoscapeComponentProps {
    elements: cytoscape.ElementDefinition[];
    layout?: cytoscape.LayoutOptions;
    stylesheet?: any; // reducing strictness here to avoid conflicts
    cy?: (cy: cytoscape.Core) => void;
    className?: string;
    style?: React.CSSProperties;
    wheelSensitivity?: number;
    // Add other props as needed
  }

  export default class CytoscapeComponent extends Component<CytoscapeComponentProps> { }
}
