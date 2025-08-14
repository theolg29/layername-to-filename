/*
 * Figma Plugin: Export with URL
 *
 * This plugin helps bridge the gap between Figma and Eagle App.
 * It automates the process of exporting a selected layer and renaming the file
 * using a URL found in the layer's name.
 */

// Show the UI when the plugin starts
figma.showUI(__html__, { width: 400, height: 300 });

// Store pour les noms résolus (en cas de doublons)
const resolvedNamesStore = new Map<string, string>();

// Listen for messages from the UI
figma.ui.onmessage = async (msg) => {
  if (msg.type === 'export-image') {
    await exportSelectedLayers();
  }
  
  if (msg.type === 'export-next-node') {
    const resolvedName = resolvedNamesStore.get(msg.nodeId);
    await exportSingleNodeById(msg.nodeId, resolvedName);
  }
  
  if (msg.type === 'continue-with-duplicates') {
    // L'utilisateur a confirmé vouloir continuer malgré les doublons
    const selection = figma.currentPage.selection;
    startExportWithDuplicateResolution(selection);
  }
  
  if (msg.type === 'cancel') {
    figma.closePlugin();
  }
};

async function exportSelectedLayers() {
  try {
    // Get the current selection
    const selection = figma.currentPage.selection;
    
    // Check if there are items selected
    if (selection.length === 0) {
      figma.notify("Veuillez sélectionner au moins un élément à exporter.");
      return;
    }

    // Extract URLs and check for duplicates
    const urlRegex = /(https?:\/\/[^\s]+)/;
    const urlCounts = new Map();
    const duplicateUrls = [];

    for (const node of selection) {
      const layerName = node.name;
      const urlMatch = layerName.match(urlRegex);
      
      if (urlMatch) {
        const url = urlMatch[1];
        const count = urlCounts.get(url) || 0;
        urlCounts.set(url, count + 1);
        
        if (count === 1) { // Deuxième occurrence = première duplication
          duplicateUrls.push(url);
        }
      }
    }

    // If duplicates found, ask user confirmation
    if (duplicateUrls.length > 0) {
      figma.ui.postMessage({
        type: 'duplicate-urls-warning',
        duplicateUrls: duplicateUrls,
        totalSelection: selection.length
      });
      return; // Attendre la réponse de l'utilisateur
    }

    // No duplicates, proceed with export
    startExport(selection);
    
  } catch (error) {
    console.error('Error during export initialization:', error);
    figma.notify("Erreur lors de l'initialisation de l'exportation.");
    figma.ui.postMessage({ 
      type: 'error',
      message: 'Erreur système lors de l\'initialisation',
      details: String(error)
    });
  }
}

function startExport(selection: readonly SceneNode[]) {
  // Send the list of nodes to UI for sequential processing
  figma.ui.postMessage({
    type: 'start-sequential-export',
    nodes: selection.map((node, index) => ({
      id: node.id,
      name: node.name,
      index: index + 1,
      total: selection.length
    }))
  });
}

function startExportWithDuplicateResolution(selection: readonly SceneNode[]) {
  // Vider le store des noms résolus
  resolvedNamesStore.clear();
  
  // Créer une map pour compter les occurrences de chaque URL
  const urlRegex = /(https?:\/\/[^\s]+)/;
  const urlCounters = new Map<string, number>();
  
  // Créer la liste des nœuds avec résolution automatique des doublons
  const nodesWithResolvedNames = selection.map((node, index) => {
    const layerName = node.name;
    const urlMatch = layerName.match(urlRegex);
    
    let resolvedName = layerName;
    
    if (urlMatch) {
      const url = urlMatch[1];
      const currentCount = urlCounters.get(url) || 0;
      urlCounters.set(url, currentCount + 1);
      
      // Si c'est la deuxième occurrence ou plus, ajouter /photo/X
      if (currentCount > 0) {
        resolvedName = layerName.replace(url, `${url}/photo/${currentCount + 1}`);
      }
    }
    
    // Stocker le nom résolu pour ce nœud
    if (resolvedName !== layerName) {
      resolvedNamesStore.set(node.id, resolvedName);
    }
    
    return {
      id: node.id,
      name: resolvedName, // Nom résolu avec /photo/X si nécessaire
      originalName: layerName, // Nom original pour référence
      index: index + 1,
      total: selection.length
    };
  });

  // Envoyer la liste avec les noms résolus
  figma.ui.postMessage({
    type: 'start-sequential-export',
    nodes: nodesWithResolvedNames
  });
}

async function exportSingleNodeById(nodeId: string, resolvedName?: string) {
  try {
    const selectedNode = await figma.getNodeByIdAsync(nodeId);
    
    if (!selectedNode) {
      throw new Error("Élément non trouvé");
    }
    
    // Vérifier que c'est un SceneNode
    if (selectedNode.type === 'PAGE' || selectedNode.type === 'DOCUMENT') {
      throw new Error("Ce type d'élément ne peut pas être exporté");
    }
    
    await exportAndDownloadSingleNode(selectedNode as SceneNode, 1, 1, resolvedName);
    
    // Notifier que l'export est terminé pour ce nœud
    figma.ui.postMessage({
      type: 'node-exported',
      nodeId: nodeId
    });
    
  } catch (error) {
    console.error(`Error exporting node with ID ${nodeId}:`, error);
    figma.ui.postMessage({
      type: 'export-error',
      nodeId: nodeId,
      message: error instanceof Error ? error.message : 'Erreur inconnue'
    });
  }
}

async function exportAndDownloadSingleNode(selectedNode: SceneNode, index: number, total: number, resolvedName?: string) {
  try {
    // Debug information
    console.log(`Exporting ${index}/${total}:`, {
      name: selectedNode.name,
      resolvedName: resolvedName,
      type: selectedNode.type,
      id: selectedNode.id,
      hasExportAsync: 'exportAsync' in selectedNode
    });
    
    // Use resolved name if provided, otherwise use the original name
    const layerName = resolvedName || selectedNode.name;
    
    // Extract URL from layer name using regex
    // Support both full URLs (https://...) and cleaned URLs (domain.com_path_...)
    const fullUrlRegex = /(https?:\/\/[^\s]+)/;
    const cleanUrlRegex = /([a-zA-Z0-9-]+\.[a-zA-Z]{2,}(?:_[a-zA-Z0-9-_]+)*)/;
    
    let urlMatch = layerName.match(fullUrlRegex);
    let extractedUrl = '';
    let isCleanedFormat = false;
    
    if (urlMatch) {
      // Full URL found (https://...)
      extractedUrl = urlMatch[1];
    } else {
      // Try to find cleaned URL format (domain.com_path_...)
      urlMatch = layerName.match(cleanUrlRegex);
      if (urlMatch) {
        // Convert cleaned format back to full URL
        extractedUrl = 'https://' + urlMatch[1].replace(/_/g, '/');
        isCleanedFormat = true;
      }
    }
    
    if (!extractedUrl) {
      throw new Error(`Aucune URL trouvée dans "${layerName}"`);
    }
    
    // Clean the URL to create a valid filename
    let filename = '';
    
    if (isCleanedFormat && urlMatch) {
      // If URL was already in cleaned format, use it as base for filename
      filename = urlMatch[1];
    } else {
      // If URL was in full format, clean it
      filename = extractedUrl
        .replace(/https?:\/\//, '') // Remove protocol
        .replace(/[/\\:*?"<>|]/g, '_'); // Replace invalid filename characters
    }
    
    filename = filename
      .replace(/__+/g, '_') // Replace multiple underscores with single
      .substring(0, 100); // Limit length
    
    // Ensure filename is not empty
    if (!filename || filename.trim() === '') {
      filename = 'exported_image';
    }
    
    // Add .png extension
    filename = filename + '.png';
    
    // Check if the node can be exported
    if (!('exportAsync' in selectedNode)) {
      throw new Error(`L'élément "${layerName}" ne peut pas être exporté`);
    }
    
    // Check if the node has valid bounds
    if ('width' in selectedNode && 'height' in selectedNode) {
      if (selectedNode.width === 0 || selectedNode.height === 0) {
        throw new Error(`L'élément "${layerName}" a une taille nulle`);
      }
    }
    
    // Export settings - 1x quality (taille originale)
    const exportSettings = {
      format: 'PNG' as const,
      constraint: {
        type: 'SCALE' as const,
        value: 1 // 1x pour la taille originale
      }
    };
    
    // Export the node
    const bytes = await selectedNode.exportAsync(exportSettings);
    
    // Send immediately for download (no storage)
    figma.ui.postMessage({
      type: 'download-single',
      filename: filename,
      bytes: Array.from(bytes),
      originalUrl: extractedUrl,
      index: index,
      total: total
    });
    
  } catch (error) {
    console.error(`Error exporting node ${selectedNode.name}:`, error);
    throw error; // Re-throw to be caught by the main export function
  }
}
