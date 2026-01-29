# KubeSolver

A ChatGPT App that solves Rubik's Cubes from photos with step-by-step interactive solutions.

## Features

- **Image Analysis**: Upload photos of your Rubik's cube - ChatGPT's vision analyzes the colors
- **Step-by-Step Solutions**: Uses the beginner's layer-by-layer method with clear explanations
- **Interactive Widget**: Visualize the cube and play through the solution at your own pace
- **Practice Mode**: Generate scrambled cubes to practice solving
- **Move Notation Help**: Learn standard Rubik's cube notation

## Architecture

This app is designed to be **serverless-friendly**:

- **Image analysis** leverages ChatGPT's built-in vision capabilities - no custom CV needed
- **Solving algorithm** runs entirely client-side in the widget
- **MCP server** is lightweight - just tool definitions and static content

## Project Structure

```
KubeSolver/
├── server.js           # MCP server with tool definitions
├── public/
│   └── cube-widget.html  # Interactive widget (includes solver)
├── package.json
└── README.md
```

## Tools

| Tool | Description |
|------|-------------|
| `analyze_cube_image` | Validates cube colors extracted from images |
| `input_cube_colors` | Manually enter cube state |
| `solve_cube` | Generate step-by-step solution |
| `scramble_cube` | Create random scrambles for practice |
| `explain_notation` | Explain move notation |

## How It Works

1. **User uploads a cube photo** - ChatGPT uses its vision to identify colors
2. **Colors are validated** - The app checks for valid cube configuration
3. **Solution is calculated** - Client-side solver uses beginner's method
4. **Interactive playback** - User steps through moves with visual feedback

## Solution Method

The solver uses the **Beginner's Layer-by-Layer Method**:

1. **White Cross** - Create cross on white face with matching edges
2. **White Corners** - Complete the first layer
3. **Second Layer** - Insert middle layer edges
4. **Yellow Cross** - Form cross on yellow face
5. **Yellow Face** - Orient all yellow pieces
6. **Position Corners** - Place corners correctly
7. **Position Edges** - Final step to solve

## Development

### Prerequisites

- Node.js 18+
- npm

### Installation

```bash
npm install
```

### Running Locally

```bash
npm start
```

The MCP server uses stdio transport. For local testing with ChatGPT:

1. Enable Developer Mode in ChatGPT (Settings → Apps & Connectors → Advanced)
2. Use ngrok or similar to expose your local server
3. Add as a connector in ChatGPT

### Testing with MCP Inspector

```bash
npx @modelcontextprotocol/inspector@latest
```

## Cube Notation

| Move | Description |
|------|-------------|
| R | Right face clockwise |
| R' | Right face counter-clockwise |
| R2 | Right face 180° |
| L, L', L2 | Left face |
| U, U', U2 | Up/Top face |
| D, D', D2 | Down/Bottom face |
| F, F', F2 | Front face |
| B, B', B2 | Back face |

## Color Codes

| Code | Color |
|------|-------|
| W | White |
| Y | Yellow |
| R | Red |
| O | Orange |
| B | Blue |
| G | Green |

## License

MIT
