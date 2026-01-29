/**
 * KubeSolver - ChatGPT App MCP Server
 *
 * A lightweight, serverless-friendly Rubik's Cube solver.
 * - Image analysis leverages ChatGPT's built-in vision capabilities
 * - Solving logic runs client-side in the widget
 * - Server only defines tools and serves the widget
 */

import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));

/**
 * Create the MCP server
 */
const server = new McpServer({
  name: 'KubeSolver',
  version: '1.0.0'
});

/**
 * Color schema for cube faces
 */
const colorSchema = z.enum(['W', 'Y', 'R', 'O', 'B', 'G']).describe(
  'Color code: W=white, Y=yellow, R=red, O=orange, B=blue, G=green'
);

const faceSchema = z.array(colorSchema).length(9).describe(
  'Array of 9 colors for a face, ordered left-to-right, top-to-bottom'
);

/**
 * Tool: analyze_cube_image
 *
 * This tool is called by ChatGPT after it uses its vision capability
 * to examine the cube image. ChatGPT extracts the colors and passes
 * them here for validation.
 */
server.tool(
  'analyze_cube_image',
  {
    description: `Validate and process Rubik's cube colors extracted from an image.

IMPORTANT: Before calling this tool, you (ChatGPT) should examine the cube image and identify the colors visible on each face. Look for:
- 6 standard Rubik's cube colors: White, Yellow, Red, Orange, Blue, Green
- Each visible face has 9 stickers in a 3x3 grid
- Record colors left-to-right, top-to-bottom for each face

If the image is unclear, blurry, or doesn't show a Rubik's cube clearly, inform the user instead of calling this tool.

The user typically needs to provide images of multiple sides (or rotate the cube) to capture all 6 faces.`,
    inputSchema: z.object({
      faces_visible: z.number().min(1).max(3).describe('How many faces are visible in this image (1-3)'),
      face_colors: z.object({
        U: faceSchema.optional().describe('Top/Up face - white center in solved state'),
        D: faceSchema.optional().describe('Bottom/Down face - yellow center in solved state'),
        F: faceSchema.optional().describe('Front face - green center in solved state'),
        B: faceSchema.optional().describe('Back face - blue center in solved state'),
        L: faceSchema.optional().describe('Left face - orange center in solved state'),
        R: faceSchema.optional().describe('Right face - red center in solved state')
      }).describe('Colors detected for each visible face'),
      image_quality: z.enum(['good', 'acceptable', 'poor']).describe('Quality of the image for color detection'),
      notes: z.string().optional().describe('Any issues or observations about the image')
    }),
    _meta: {
      'openai/outputTemplate': 'ui://kubesolver/widget',
      'openai/toolInvocation/invoking': 'Processing cube image...',
      'openai/toolInvocation/invoked': 'Image processed'
    },
    annotations: {
      readOnlyHint: true
    }
  },
  async ({ faces_visible, face_colors, image_quality, notes }) => {
    const capturedFaces = Object.keys(face_colors).filter(
      f => face_colors[f] && face_colors[f].length === 9
    );
    const allFaces = ['U', 'D', 'F', 'B', 'L', 'R'];
    const missingFaces = allFaces.filter(f => !capturedFaces.includes(f));

    const faceNames = {
      U: 'Top (white center)',
      D: 'Bottom (yellow center)',
      F: 'Front (green center)',
      B: 'Back (blue center)',
      L: 'Left (orange center)',
      R: 'Right (red center)'
    };

    // Validate color counts if we have all faces
    let validationErrors = [];
    if (capturedFaces.length === 6) {
      const colorCount = { W: 0, Y: 0, R: 0, O: 0, B: 0, G: 0 };
      for (const face of allFaces) {
        for (const color of face_colors[face]) {
          colorCount[color] = (colorCount[color] || 0) + 1;
        }
      }

      for (const [color, count] of Object.entries(colorCount)) {
        if (count !== 9) {
          const colorNames = { W: 'White', Y: 'Yellow', R: 'Red', O: 'Orange', B: 'Blue', G: 'Green' };
          validationErrors.push(`${colorNames[color]} appears ${count} times (should be 9)`);
        }
      }
    }

    const isComplete = capturedFaces.length === 6;
    const isValid = isComplete && validationErrors.length === 0;

    let message;
    if (isValid) {
      message = 'All 6 faces captured successfully! The cube is ready to solve.';
    } else if (isComplete) {
      message = `All faces captured but there are issues: ${validationErrors.join('; ')}. Please double-check the colors.`;
    } else {
      message = `Captured ${capturedFaces.length}/6 faces. Still need: ${missingFaces.map(f => faceNames[f]).join(', ')}`;
    }

    return {
      content: [{
        type: 'text',
        text: message + (notes ? `\n\nNotes: ${notes}` : '')
      }],
      structuredContent: {
        type: 'image_analysis',
        analysis: {
          usable: isValid,
          partial: isComplete && !isValid,
          faces_captured: capturedFaces,
          faces_missing: missingFaces,
          cube_state: isValid ? face_colors : null,
          validation_errors: validationErrors,
          image_quality,
          reason: message,
          next_steps: isValid ? ['Ready to solve!'] :
            missingFaces.map(f => `Take a photo showing the ${faceNames[f]} face`)
        }
      }
    };
  }
);

/**
 * Tool: input_cube_colors
 *
 * For users who want to manually enter their cube state
 */
server.tool(
  'input_cube_colors',
  {
    description: `Manually input the Rubik's cube state when the user describes colors or prefers not to use images.

Each face needs 9 colors specified in order (reading like a book: left-to-right, top-to-bottom).
Use color codes: W=white, Y=yellow, R=red, O=orange, B=blue, G=green

Standard cube orientation:
- U (Up/Top): white center
- D (Down/Bottom): yellow center
- F (Front): green center
- B (Back): blue center
- L (Left): orange center
- R (Right): red center`,
    inputSchema: z.object({
      U: faceSchema.describe('Top face colors'),
      D: faceSchema.describe('Bottom face colors'),
      F: faceSchema.describe('Front face colors'),
      B: faceSchema.describe('Back face colors'),
      L: faceSchema.describe('Left face colors'),
      R: faceSchema.describe('Right face colors')
    }),
    _meta: {
      'openai/outputTemplate': 'ui://kubesolver/widget',
      'openai/toolInvocation/invoking': 'Setting up cube...',
      'openai/toolInvocation/invoked': 'Cube ready'
    },
    annotations: {
      readOnlyHint: true
    }
  },
  async (cube) => {
    // Validate color counts
    const colorCount = { W: 0, Y: 0, R: 0, O: 0, B: 0, G: 0 };
    for (const face of ['U', 'D', 'F', 'B', 'L', 'R']) {
      for (const color of cube[face]) {
        colorCount[color] = (colorCount[color] || 0) + 1;
      }
    }

    const errors = [];
    const colorNames = { W: 'White', Y: 'Yellow', R: 'Red', O: 'Orange', B: 'Blue', G: 'Green' };

    for (const [color, count] of Object.entries(colorCount)) {
      if (count !== 9) {
        errors.push(`${colorNames[color]} appears ${count} times (should be 9)`);
      }
    }

    // Check if solved
    const isSolved = ['U', 'D', 'F', 'B', 'L', 'R'].every(
      face => cube[face].every(c => c === cube[face][4])
    );

    if (errors.length > 0) {
      return {
        content: [{
          type: 'text',
          text: `Invalid cube configuration: ${errors.join('; ')}`
        }],
        structuredContent: {
          type: 'validation_error',
          errors
        }
      };
    }

    return {
      content: [{
        type: 'text',
        text: isSolved
          ? 'This cube is already solved!'
          : 'Cube state captured! Ready to solve.'
      }],
      structuredContent: {
        type: 'cube_state',
        cube,
        solved: isSolved
      }
    };
  }
);

/**
 * Tool: solve_cube
 *
 * Takes a cube state and returns the solution.
 * The actual solving algorithm runs in the widget for a smooth animated experience.
 */
server.tool(
  'solve_cube',
  {
    description: `Solve a Rubik's cube and display an interactive step-by-step solution.

The solution uses the beginner's layer-by-layer method:
1. White Cross - edges on top face
2. White Corners - complete first layer
3. Second Layer - middle layer edges
4. Yellow Cross - cross on bottom
5. Yellow Face - complete bottom face
6. Position Corners - correct corner positions
7. Position Edges - final step

The widget will show an animated 3D visualization where users can step through the solution.`,
    inputSchema: z.object({
      cube: z.object({
        U: faceSchema,
        D: faceSchema,
        F: faceSchema,
        B: faceSchema,
        L: faceSchema,
        R: faceSchema
      }).describe('The cube state to solve')
    }),
    _meta: {
      'openai/outputTemplate': 'ui://kubesolver/widget',
      'openai/widgetAccessible': true,
      'openai/toolInvocation/invoking': 'Finding solution...',
      'openai/toolInvocation/invoked': 'Solution ready!'
    },
    annotations: {
      readOnlyHint: true
    }
  },
  async ({ cube }) => {
    // The widget handles the actual solving - we just pass through
    // This keeps the server lightweight
    return {
      content: [{
        type: 'text',
        text: 'Solution calculated! Use the interactive widget to step through the moves.'
      }],
      structuredContent: {
        type: 'solve_request',
        cube,
        // Widget will solve client-side
        solveClientSide: true
      }
    };
  }
);

/**
 * Tool: scramble_cube
 *
 * Generate a random scramble for practice
 */
server.tool(
  'scramble_cube',
  {
    description: 'Generate a randomly scrambled cube for practice solving.',
    inputSchema: z.object({
      moves: z.number().min(5).max(25).default(20).describe('Number of scramble moves (5-25)')
    }),
    _meta: {
      'openai/outputTemplate': 'ui://kubesolver/widget',
      'openai/toolInvocation/invoking': 'Scrambling...',
      'openai/toolInvocation/invoked': 'Cube scrambled!'
    },
    annotations: {
      readOnlyHint: true
    }
  },
  async ({ moves = 20 }) => {
    // Generate random scramble
    const possibleMoves = ['U', "U'", 'U2', 'D', "D'", 'D2', 'R', "R'", 'R2', 'L', "L'", 'L2', 'F', "F'", 'F2', 'B', "B'", 'B2'];
    const scramble = [];
    let lastFace = '';

    for (let i = 0; i < moves; i++) {
      let move;
      do {
        move = possibleMoves[Math.floor(Math.random() * possibleMoves.length)];
      } while (move[0] === lastFace);
      scramble.push(move);
      lastFace = move[0];
    }

    // Apply scramble to solved cube
    let cube = {
      U: ['W', 'W', 'W', 'W', 'W', 'W', 'W', 'W', 'W'],
      D: ['Y', 'Y', 'Y', 'Y', 'Y', 'Y', 'Y', 'Y', 'Y'],
      F: ['G', 'G', 'G', 'G', 'G', 'G', 'G', 'G', 'G'],
      B: ['B', 'B', 'B', 'B', 'B', 'B', 'B', 'B', 'B'],
      L: ['O', 'O', 'O', 'O', 'O', 'O', 'O', 'O', 'O'],
      R: ['R', 'R', 'R', 'R', 'R', 'R', 'R', 'R', 'R']
    };

    for (const move of scramble) {
      cube = applyMove(cube, move);
    }

    return {
      content: [{
        type: 'text',
        text: `Scrambled with ${moves} moves: ${scramble.join(' ')}`
      }],
      structuredContent: {
        type: 'scrambled_cube',
        cube,
        scramble,
        scrambleNotation: scramble.join(' ')
      }
    };
  }
);

/**
 * Tool: explain_notation
 *
 * Explain cube notation to users
 */
server.tool(
  'explain_notation',
  {
    description: 'Explain Rubik\'s cube move notation to the user.',
    inputSchema: z.object({
      moves: z.string().optional().describe('Specific moves to explain, or leave empty for general explanation')
    }),
    _meta: {
      'openai/toolInvocation/invoking': 'Preparing explanation...',
      'openai/toolInvocation/invoked': 'Ready'
    },
    annotations: {
      readOnlyHint: true
    }
  },
  async ({ moves }) => {
    const notation = {
      'R': 'Right face clockwise (90°)',
      "R'": 'Right face counter-clockwise (90°)',
      'R2': 'Right face 180°',
      'L': 'Left face clockwise (90°)',
      "L'": 'Left face counter-clockwise (90°)',
      'L2': 'Left face 180°',
      'U': 'Top/Up face clockwise (90°)',
      "U'": 'Top/Up face counter-clockwise (90°)',
      'U2': 'Top/Up face 180°',
      'D': 'Bottom/Down face clockwise (90°)',
      "D'": 'Bottom/Down face counter-clockwise (90°)',
      'D2': 'Bottom/Down face 180°',
      'F': 'Front face clockwise (90°)',
      "F'": 'Front face counter-clockwise (90°)',
      'F2': 'Front face 180°',
      'B': 'Back face clockwise (90°)',
      "B'": 'Back face counter-clockwise (90°)',
      'B2': 'Back face 180°'
    };

    let explanation;
    if (moves) {
      const requested = moves.trim().split(/\s+/);
      explanation = requested.map(m => `**${m}**: ${notation[m] || 'Unknown move'}`).join('\n');
    } else {
      explanation = `# Rubik's Cube Notation

**Face Names:**
- **R** = Right face
- **L** = Left face
- **U** = Up/Top face
- **D** = Down/Bottom face
- **F** = Front face
- **B** = Back face

**Modifiers:**
- No modifier = clockwise 90° turn
- **'** (apostrophe) = counter-clockwise 90° turn
- **2** = 180° turn (half turn)

**Examples:**
- R = Turn right face clockwise
- R' = Turn right face counter-clockwise
- R2 = Turn right face 180°

**Tip:** "Clockwise" means as if you're looking directly at that face.`;
    }

    return {
      content: [{
        type: 'text',
        text: explanation
      }],
      structuredContent: {
        type: 'notation_explanation',
        notation
      }
    };
  }
);

// Helper function for scrambling
function applyMove(cube, move) {
  const result = JSON.parse(JSON.stringify(cube));
  const face = move[0];
  const modifier = move.slice(1);

  let times = modifier === "'" ? 3 : modifier === '2' ? 2 : 1;

  for (let i = 0; i < times; i++) {
    rotateFaceCW(result, face);
  }

  return result;
}

function rotateFaceCW(cube, face) {
  // Rotate the face itself
  const f = cube[face];
  cube[face] = [f[6], f[3], f[0], f[7], f[4], f[1], f[8], f[5], f[2]];

  // Rotate adjacent edges
  switch (face) {
    case 'U': {
      const temp = [cube.F[0], cube.F[1], cube.F[2]];
      [cube.F[0], cube.F[1], cube.F[2]] = [cube.R[0], cube.R[1], cube.R[2]];
      [cube.R[0], cube.R[1], cube.R[2]] = [cube.B[0], cube.B[1], cube.B[2]];
      [cube.B[0], cube.B[1], cube.B[2]] = [cube.L[0], cube.L[1], cube.L[2]];
      [cube.L[0], cube.L[1], cube.L[2]] = temp;
      break;
    }
    case 'D': {
      const temp = [cube.F[6], cube.F[7], cube.F[8]];
      [cube.F[6], cube.F[7], cube.F[8]] = [cube.L[6], cube.L[7], cube.L[8]];
      [cube.L[6], cube.L[7], cube.L[8]] = [cube.B[6], cube.B[7], cube.B[8]];
      [cube.B[6], cube.B[7], cube.B[8]] = [cube.R[6], cube.R[7], cube.R[8]];
      [cube.R[6], cube.R[7], cube.R[8]] = temp;
      break;
    }
    case 'R': {
      const temp = [cube.F[2], cube.F[5], cube.F[8]];
      [cube.F[2], cube.F[5], cube.F[8]] = [cube.D[2], cube.D[5], cube.D[8]];
      [cube.D[2], cube.D[5], cube.D[8]] = [cube.B[6], cube.B[3], cube.B[0]];
      [cube.B[6], cube.B[3], cube.B[0]] = [cube.U[2], cube.U[5], cube.U[8]];
      [cube.U[2], cube.U[5], cube.U[8]] = temp;
      break;
    }
    case 'L': {
      const temp = [cube.F[0], cube.F[3], cube.F[6]];
      [cube.F[0], cube.F[3], cube.F[6]] = [cube.U[0], cube.U[3], cube.U[6]];
      [cube.U[0], cube.U[3], cube.U[6]] = [cube.B[8], cube.B[5], cube.B[2]];
      [cube.B[8], cube.B[5], cube.B[2]] = [cube.D[0], cube.D[3], cube.D[6]];
      [cube.D[0], cube.D[3], cube.D[6]] = temp;
      break;
    }
    case 'F': {
      const temp = [cube.U[6], cube.U[7], cube.U[8]];
      [cube.U[6], cube.U[7], cube.U[8]] = [cube.L[8], cube.L[5], cube.L[2]];
      [cube.L[8], cube.L[5], cube.L[2]] = [cube.D[2], cube.D[1], cube.D[0]];
      [cube.D[2], cube.D[1], cube.D[0]] = [cube.R[0], cube.R[3], cube.R[6]];
      [cube.R[0], cube.R[3], cube.R[6]] = temp;
      break;
    }
    case 'B': {
      const temp = [cube.U[0], cube.U[1], cube.U[2]];
      [cube.U[0], cube.U[1], cube.U[2]] = [cube.R[2], cube.R[5], cube.R[8]];
      [cube.R[2], cube.R[5], cube.R[8]] = [cube.D[8], cube.D[7], cube.D[6]];
      [cube.D[8], cube.D[7], cube.D[6]] = [cube.L[6], cube.L[3], cube.L[0]];
      [cube.L[6], cube.L[3], cube.L[0]] = temp;
      break;
    }
  }
}

/**
 * Register the widget resource
 */
server.resource(
  'ui://kubesolver/widget',
  {
    name: 'KubeSolver Widget',
    description: 'Interactive Rubik\'s cube visualization with step-by-step solution playback',
    mimeType: 'text/html+skybridge',
    _meta: {
      'openai/widgetDescription': 'Shows cube state and animates through solution steps. Users can play/pause and step through moves.',
      'openai/widgetPrefersBorder': true
    }
  },
  async () => {
    const widgetPath = join(__dirname, 'public', 'cube-widget.html');
    const content = readFileSync(widgetPath, 'utf-8');
    return {
      contents: [{
        uri: 'ui://kubesolver/widget',
        mimeType: 'text/html+skybridge',
        text: content
      }]
    };
  }
);

/**
 * Start the server using stdio transport
 */
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error('KubeSolver MCP server running');
}

main().catch(console.error);
