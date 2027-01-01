#!/bin/bash
# mk.sh slug "Title" "description": write the tiny page around a game
D=../../games/play/$1; mkdir -p $D
cat > $D/index.html <<H
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>$2 · Arklon Arcade</title>
<meta name="description" content="$3">
<meta name="theme-color" content="#0b1016">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Exo+2:wght@700;800&family=Figtree:wght@500;600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="../../kit/arcade-kit.css">
</head>
<body>
<script src="../../kit/arcade-kit.js"></script>
<script src="game.js"></script>
</body>
</html>
H
