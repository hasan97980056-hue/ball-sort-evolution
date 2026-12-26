import type { BallPackConfig } from './evolutionEngine';

export type CharacterMood = 'idle' | 'excited' | 'flying' | 'happy';

function pathRoundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
}

function drawCuteEyesAndMouth(
    ctx: CanvasRenderingContext2D,
    r: number,
    mood: CharacterMood,
    blinking: boolean,
    opts?: {
        eyeColor?: string;
        cheeks?: boolean;
        oneEye?: boolean;
        threeEyes?: boolean;
        beak?: boolean;
        fang?: boolean;
        whiskers?: boolean;
        eyeYOffset?: number;
    }
): void {
    const eyeColor = opts?.eyeColor || '#1A1128';
    const eyeY = -r * 0.06 + (opts?.eyeYOffset || 0);
    const eyeX = r * 0.32;
    const eyeR = r * 0.145;

    if (opts?.cheeks !== false) {
        ctx.fillStyle = 'rgba(255, 92, 145, 0.45)';
        ctx.beginPath();
        ctx.ellipse(-r * 0.48, eyeY + r * 0.22, r * 0.15, r * 0.085, 0, 0, Math.PI * 2);
        ctx.ellipse(r * 0.48, eyeY + r * 0.22, r * 0.15, r * 0.085, 0, 0, Math.PI * 2);
        ctx.fill();
    }

    if (opts?.whiskers) {
        ctx.strokeStyle = 'rgba(26, 17, 40, 0.72)';
        ctx.lineWidth = Math.max(1, r * 0.055);
        ctx.lineCap = 'round';
        for (const dir of [-1, 1]) {
            ctx.beginPath();
            ctx.moveTo(dir * r * 0.44, eyeY + r * 0.18);
            ctx.lineTo(dir * r * 0.78, eyeY + r * 0.12);
            ctx.moveTo(dir * r * 0.44, eyeY + r * 0.26);
            ctx.lineTo(dir * r * 0.76, eyeY + r * 0.3);
            ctx.stroke();
        }
    }

    const drawSingleEye = (cx: number, cy: number, rad: number) => {
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(cx, cy, rad, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = eyeColor;
        ctx.lineWidth = Math.max(1, r * 0.065);
        ctx.stroke();

        if (blinking) {
            ctx.strokeStyle = eyeColor;
            ctx.lineWidth = Math.max(1.5, r * 0.09);
            ctx.beginPath();
            ctx.moveTo(cx - rad * 0.65, cy);
            ctx.lineTo(cx + rad * 0.65, cy);
            ctx.stroke();
        } else {
            ctx.fillStyle = eyeColor;
            ctx.beginPath();
            ctx.arc(cx, cy, rad * 0.56, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#FFFFFF';
            ctx.beginPath();
            ctx.arc(cx - rad * 0.22, cy - rad * 0.22, rad * 0.22, 0, Math.PI * 2);
            ctx.fill();
        }
    };

    if (opts?.oneEye) {
        drawSingleEye(0, eyeY - r * 0.04, r * 0.31);
    } else if (opts?.threeEyes) {
        drawSingleEye(-r * 0.34, eyeY + r * 0.02, r * 0.16);
        drawSingleEye(0, eyeY - r * 0.2, r * 0.18);
        drawSingleEye(r * 0.34, eyeY + r * 0.02, r * 0.16);
    } else if (mood === 'happy') {
        ctx.strokeStyle = eyeColor;
        ctx.lineWidth = Math.max(1.7, r * 0.115);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(-eyeX, eyeY + r * 0.05, eyeR * 1.15, Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(eyeX, eyeY + r * 0.05, eyeR * 1.15, Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
    } else if (blinking) {
        ctx.strokeStyle = eyeColor;
        ctx.lineWidth = Math.max(1.6, r * 0.1);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-eyeX - eyeR, eyeY);
        ctx.lineTo(-eyeX + eyeR, eyeY);
        ctx.moveTo(eyeX - eyeR, eyeY);
        ctx.lineTo(eyeX + eyeR, eyeY);
        ctx.stroke();
    } else {
        for (const sx of [-eyeX, eyeX]) {
            // Subtle white sclera rim + glossy dark pupil + twin star catchlights
            ctx.fillStyle = '#FFFFFF';
            ctx.beginPath();
            ctx.arc(sx, eyeY, (mood === 'excited' ? eyeR * 1.24 : eyeR * 1.12), 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = eyeColor;
            ctx.beginPath();
            ctx.arc(sx, eyeY, (mood === 'excited' ? eyeR * 1.04 : eyeR * 0.94), 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#FFFFFF';
            ctx.beginPath();
            ctx.arc(sx - eyeR * 0.34, eyeY - eyeR * 0.34, eyeR * 0.42, 0, Math.PI * 2);
            ctx.fill();
            ctx.beginPath();
            ctx.arc(sx + eyeR * 0.3, eyeY + eyeR * 0.3, eyeR * 0.18, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    // Beak or Expressive Mouth
    if (opts?.beak) {
        ctx.fillStyle = '#FF9500';
        ctx.strokeStyle = '#7A3800';
        ctx.lineWidth = Math.max(1, r * 0.06);
        ctx.beginPath();
        ctx.moveTo(-r * 0.16, eyeY + r * 0.18);
        ctx.lineTo(r * 0.16, eyeY + r * 0.18);
        ctx.lineTo(0, eyeY + r * 0.42);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        return;
    }

    ctx.strokeStyle = eyeColor;
    ctx.fillStyle = '#FF5286';
    ctx.lineWidth = Math.max(1.4, r * 0.09);
    ctx.lineCap = 'round';
    if (mood === 'flying') {
        ctx.beginPath();
        ctx.arc(0, eyeY + r * 0.32, r * 0.125, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
    } else if (mood === 'excited' || mood === 'happy') {
        ctx.beginPath();
        ctx.arc(0, eyeY + r * 0.24, r * 0.2, 0.08, Math.PI - 0.08);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
    } else {
        ctx.beginPath();
        ctx.arc(0, eyeY + r * 0.2, r * 0.16, 0.2, Math.PI - 0.2);
        ctx.stroke();
    }

    if (opts?.fang && mood !== 'flying') {
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.moveTo(-r * 0.13, eyeY + r * 0.26);
        ctx.lineTo(-r * 0.07, eyeY + r * 0.4);
        ctx.lineTo(-r * 0.01, eyeY + r * 0.26);
        ctx.closePath();
        ctx.fill();
    }
}

/**
 * PACK 1: KAWAII CRITTERS (10 distinct cel-shaded animals with crisp outlines, whiskers, beaks & tufts)
 */
function drawCritter(ctx: CanvasRenderingContext2D, r: number, colorId: number, main: string, light: string, dark: string, mood: CharacterMood, blinking: boolean): void {
    ctx.save();
    ctx.strokeStyle = dark;
    ctx.lineWidth = Math.max(1.2, r * 0.075);

    if (colorId === 1 || colorId === 5) {
        // Fox (1) & Cat (5) pointed cel-shaded ears
        for (const dir of [-1, 1]) {
            ctx.fillStyle = main;
            ctx.beginPath();
            ctx.moveTo(dir * r * 0.28, -r * 0.72);
            ctx.lineTo(dir * r * 0.78, -r * 1.06);
            ctx.lineTo(dir * r * 0.86, -r * 0.4);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#FFD9EA';
            ctx.beginPath();
            ctx.moveTo(dir * r * 0.4, -r * 0.72);
            ctx.lineTo(dir * r * 0.69, -r * 0.94);
            ctx.lineTo(dir * r * 0.74, -r * 0.54);
            ctx.closePath();
            ctx.fill();
        }
    } else if (colorId === 2) {
        // Pink Bunny tall floppy ears
        for (const dir of [-1, 1]) {
            ctx.fillStyle = main;
            ctx.beginPath();
            ctx.ellipse(dir * r * 0.42, -r * 0.92, r * 0.21, r * 0.37, dir * 0.22, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#FFE0F0';
            ctx.beginPath();
            ctx.ellipse(dir * r * 0.42, -r * 0.92, r * 0.1, r * 0.22, dir * 0.22, 0, Math.PI * 2);
            ctx.fill();
        }
    } else if (colorId === 3) {
        // Golden Chick crest feathers
        ctx.fillStyle = light;
        ctx.beginPath();
        ctx.ellipse(-r * 0.1, -r * 0.96, r * 0.13, r * 0.23, -0.35, 0, Math.PI * 2);
        ctx.ellipse(r * 0.1, -r * 0.98, r * 0.12, r * 0.21, 0.32, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
    } else if (colorId === 6 || colorId === 9 || colorId === 10) {
        // Frog / Bear / Dino round ears
        for (const dir of [-1, 1]) {
            ctx.fillStyle = main;
            ctx.beginPath();
            ctx.arc(dir * r * 0.62, -r * 0.68, r * 0.26, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = light;
            ctx.beginPath();
            ctx.arc(dir * r * 0.62, -r * 0.68, r * 0.13, 0, Math.PI * 2);
            ctx.fill();
        }
    } else if (colorId === 8) {
        // Ladybug cute antennae + spots
        ctx.strokeStyle = '#1E1128';
        ctx.lineWidth = 1.6;
        for (const dir of [-1, 1]) {
            ctx.beginPath();
            ctx.moveTo(dir * r * 0.26, -r * 0.82);
            ctx.quadraticCurveTo(dir * r * 0.45, -r * 1.12, dir * r * 0.56, -r * 1.04);
            ctx.stroke();
            ctx.fillStyle = '#1E1128';
            ctx.beginPath();
            ctx.arc(dir * r * 0.56, -r * 1.04, r * 0.1, 0, Math.PI * 2);
            ctx.fill();
        }
    } else {
        // Shark / Penguin fin tuft
        ctx.fillStyle = light;
        ctx.beginPath();
        ctx.moveTo(-r * 0.2, -r * 0.85);
        ctx.quadraticCurveTo(0, -r * 1.2, r * 0.24, -r * 0.84);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
    }
    ctx.restore();

    // Soft muzzle patch (compact so 75%+ vibrant color remains!)
    if (colorId !== 3) {
        ctx.fillStyle = 'rgba(255, 250, 242, 0.82)';
        ctx.beginPath();
        ctx.ellipse(0, r * 0.22, r * 0.4, r * 0.27, 0, 0, Math.PI * 2);
        ctx.fill();
    }

    drawCuteEyesAndMouth(ctx, r, mood, blinking, {
        beak: colorId === 3,
        whiskers: colorId === 1 || colorId === 5,
        cheeks: true,
    });

    if (colorId !== 3) {
        ctx.fillStyle = colorId === 2 ? '#FF5E9C' : '#26172E';
        ctx.beginPath();
        ctx.ellipse(0, r * 0.08, r * 0.11, r * 0.075, 0, 0, Math.PI * 2);
        ctx.fill();
    }
}

/**
 * PACK 2: CHIBI HEROES (10 Truly Distinct Original Superhero & Mecha Archetypes — Zero Clones!)
 */
function drawChibiHero(ctx: CanvasRenderingContext2D, r: number, colorId: number, _main: string, light: string, dark: string, mood: CharacterMood, blinking: boolean): void {
    // Unique top headgear/crest per color
    ctx.save();
    ctx.strokeStyle = dark;
    ctx.lineWidth = Math.max(1.2, r * 0.07);
    if (colorId === 1 || colorId === 3) {
        // Flame / Thunder Hero Twin Winged Lightning Crest
        ctx.fillStyle = '#FFE066';
        for (const dir of [-1, 1]) {
            ctx.beginPath();
            ctx.moveTo(dir * r * 0.35, -r * 0.72);
            ctx.lineTo(dir * r * 0.86, -r * 1.02);
            ctx.lineTo(dir * r * 0.65, -r * 0.56);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
        }
    } else if (colorId === 4 || colorId === 7) {
        // Cyber Bot / Frost Mecha Antenna + Halo Core
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.86);
        ctx.lineTo(0, -r * 1.12);
        ctx.stroke();
        ctx.fillStyle = '#72F7FF';
        ctx.beginPath();
        ctx.arc(0, -r * 1.14, r * 0.14, 0, Math.PI * 2);
        ctx.fill();
    } else if (colorId === 5 || colorId === 8) {
        // Shadow Knight / Crimson Bat-Cowl pointed ears
        ctx.fillStyle = dark;
        for (const dir of [-1, 1]) {
            ctx.beginPath();
            ctx.moveTo(dir * r * 0.36, -r * 0.75);
            ctx.lineTo(dir * r * 0.68, -r * 1.12);
            ctx.lineTo(dir * r * 0.78, -r * 0.52);
            ctx.closePath();
            ctx.fill();
        }
    } else {
        // Star Ranger / Emerald Ace Headband Star Crest
        ctx.fillStyle = '#FFE066';
        ctx.beginPath();
        ctx.moveTo(0, -r * 1.1);
        ctx.lineTo(r * 0.18, -r * 0.78);
        ctx.lineTo(-r * 0.18, -r * 0.78);
        ctx.closePath();
        ctx.fill();
    }
    ctx.restore();

    // Inner Clipped Hero Face & Unique Visor/Mask Style
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, r - 0.5, 0, Math.PI * 2);
    ctx.clip();

    if (colorId === 4 || colorId === 7) {
        // Mecha Cyber-Bot: Sleek Glowing Full Neon Screen Visor!
        ctx.fillStyle = '#0D132B';
        pathRoundedRect(ctx, -r * 0.72, -r * 0.34, r * 1.44, r * 0.56, r * 0.24);
        ctx.fill();
        ctx.strokeStyle = '#75F7FF';
        ctx.lineWidth = 1.4;
        ctx.stroke();

        // Digital glowing LED eyes inside visor
        ctx.fillStyle = mood === 'happy' ? '#FFE066' : '#52FFA8';
        for (const sx of [-r * 0.28, r * 0.28]) {
            if (blinking) {
                ctx.fillRect(sx - r * 0.14, -r * 0.06, r * 0.28, 2);
            } else if (mood === 'happy') {
                ctx.strokeStyle = '#FFE066';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.arc(sx, -r * 0.02, r * 0.13, Math.PI * 1.15, Math.PI * 1.85);
                ctx.stroke();
            } else {
                pathRoundedRect(ctx, sx - r * 0.14, -r * 0.17, r * 0.28, r * 0.22, r * 0.09);
                ctx.fill();
            }
        }
        // Cute metallic speaker grill below visor
        ctx.strokeStyle = 'rgba(255,255,255,0.45)';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(-r * 0.2, r * 0.42);
        ctx.lineTo(r * 0.2, r * 0.42);
        ctx.stroke();
    } else if (colorId === 2 || colorId === 6 || colorId === 10) {
        // Goggle Ranger / Pilot Hero: Round Aviator Goggles + Bright Smile
        ctx.fillStyle = 'rgba(255, 232, 206, 0.9)';
        ctx.beginPath();
        ctx.ellipse(0, r * 0.22, r * 0.62, r * 0.44, 0, 0, Math.PI * 2);
        ctx.fill();

        // Twin Round Goggle Frames across upper eyes
        ctx.fillStyle = '#1C1438';
        for (const sx of [-r * 0.3, r * 0.3]) {
            ctx.beginPath();
            ctx.arc(sx, -r * 0.08, r * 0.26, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#FFE066';
            ctx.lineWidth = 1.5;
            ctx.stroke();
            ctx.fillStyle = blinking ? '#445577' : light;
            ctx.beginPath();
            ctx.arc(sx, -r * 0.08, r * 0.16, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#FFFFFF';
            ctx.beginPath();
            ctx.arc(sx - r * 0.06, -r * 0.14, r * 0.055, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#1C1438';
        }
        ctx.strokeStyle = '#2B1610';
        ctx.lineWidth = Math.max(1.4, r * 0.09);
        ctx.beginPath();
        ctx.arc(0, r * 0.26, r * 0.16, 0.15, Math.PI - 0.15);
        ctx.stroke();
    } else {
        // Masked Domino Superhero with Bold Angled Eyes & Metallic Forehead Emblem
        ctx.fillStyle = 'rgba(255, 230, 204, 0.88)';
        ctx.beginPath();
        ctx.ellipse(0, r * 0.28, r * 0.56, r * 0.36, 0, 0, Math.PI * 2);
        ctx.fill();

        // Pointed butterfly hero mask
        ctx.fillStyle = dark;
        ctx.beginPath();
        ctx.moveTo(-r * 0.78, -r * 0.24);
        ctx.quadraticCurveTo(0, -r * 0.05, r * 0.78, -r * 0.24);
        ctx.lineTo(r * 0.68, r * 0.14);
        ctx.quadraticCurveTo(0, r * 0.02, -r * 0.68, r * 0.14);
        ctx.closePath();
        ctx.fill();

        // Intense white superhero eye slits
        ctx.fillStyle = mood === 'happy' ? '#FFE066' : '#FFFFFF';
        for (const dir of [-1, 1]) {
            if (blinking) {
                ctx.fillRect(dir * r * 0.3 - r * 0.12, -r * 0.06, r * 0.24, 2);
            } else {
                ctx.beginPath();
                ctx.ellipse(dir * r * 0.3, -r * 0.05, r * 0.17, r * 0.1, dir * -0.22, 0, Math.PI * 2);
                ctx.fill();
            }
        }
        // Forehead gold badge
        ctx.fillStyle = '#FFE066';
        ctx.beginPath();
        ctx.arc(0, -r * 0.52, r * 0.14, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#2E1610';
        ctx.lineWidth = Math.max(1.4, r * 0.09);
        ctx.beginPath();
        ctx.arc(0, r * 0.3, r * 0.16, 0.15, Math.PI - 0.15);
        ctx.stroke();
    }
    ctx.restore();
}

/**
 * PACK 3: DESI LEGENDS (100% Original Indian Folklore & Royal Mascots — Preserves 75%+ Vibrant Ball Color!)
 * 1: Royal Tiger | 2: Lotus Princess | 3: Ladoo Prince | 4: Peacock Hero | 5: Baby Elephant (Gaju)
 * 6: Mithu Parrot | 7: Mystic Genie | 8: Sheru Lion | 9: Bandar Monkey | 10: Mango Spirit
 */
function drawDesiLegend(ctx: CanvasRenderingContext2D, r: number, colorId: number, main: string, light: string, dark: string, mood: CharacterMood, blinking: boolean): void {
    ctx.save();
    ctx.strokeStyle = dark;
    ctx.lineWidth = Math.max(1.1, r * 0.07);

    if (colorId === 1) {
        // Saffron Royal Tiger: rounded ears + forehead dark stripes + whiskers!
        for (const dir of [-1, 1]) {
            ctx.fillStyle = main;
            ctx.beginPath();
            ctx.arc(dir * r * 0.58, -r * 0.72, r * 0.24, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
        }
        ctx.fillStyle = '#2B1406';
        for (const sx of [-r * 0.22, 0, r * 0.22]) {
            ctx.beginPath();
            ctx.ellipse(sx, -r * 0.56, r * 0.06, r * 0.18, 0, 0, Math.PI * 2);
            ctx.fill();
        }
        drawCuteEyesAndMouth(ctx, r, mood, blinking, { whiskers: true });
    } else if (colorId === 2) {
        // Pink Lotus Rani: triple lotus petal tiara + pearl bindi!
        ctx.fillStyle = '#FFE478';
        for (const ang of [-0.45, 0, 0.45]) {
            ctx.save();
            ctx.rotate(ang);
            ctx.beginPath();
            ctx.ellipse(0, -r * 0.94, r * 0.15, r * 0.26, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.restore();
        }
        ctx.fillStyle = '#FFF5B8';
        ctx.beginPath();
        ctx.arc(0, -r * 0.36, r * 0.09, 0, Math.PI * 2);
        ctx.fill();
        drawCuteEyesAndMouth(ctx, r, mood, blinking);
    } else if (colorId === 3) {
        // Golden Ladoo Prince: gleaming 3-point Royal Mukut Crown + tilak!
        ctx.fillStyle = '#FFF099';
        ctx.strokeStyle = '#9E5E00';
        ctx.beginPath();
        ctx.moveTo(-r * 0.44, -r * 0.72);
        ctx.lineTo(-r * 0.38, -r * 1.06);
        ctx.lineTo(-r * 0.14, -r * 0.84);
        ctx.lineTo(0, -r * 1.15);
        ctx.lineTo(r * 0.14, -r * 0.84);
        ctx.lineTo(r * 0.38, -r * 1.06);
        ctx.lineTo(r * 0.44, -r * 0.72);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FF2A5F';
        ctx.beginPath();
        ctx.ellipse(0, -r * 0.36, r * 0.07, r * 0.14, 0, 0, Math.PI * 2);
        ctx.fill();
        drawCuteEyesAndMouth(ctx, r, mood, blinking);
    } else if (colorId === 4) {
        // Peacock Feather Hero: iridescent teal-gold feather fan crest!
        for (const ang of [-0.4, 0, 0.4]) {
            ctx.save();
            ctx.rotate(ang);
            ctx.fillStyle = '#00E5A0';
            ctx.beginPath();
            ctx.ellipse(0, -r * 1.0, r * 0.16, r * 0.26, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#FFE066';
            ctx.beginPath();
            ctx.arc(0, -r * 1.02, r * 0.08, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }
        drawCuteEyesAndMouth(ctx, r, mood, blinking, { eyeColor: '#0A102E' });
    } else if (colorId === 5) {
        // Baby Elephant (Gaju): wide cute flapping side ears + adorable curved trunk + golden tilak!
        for (const dir of [-1, 1]) {
            ctx.fillStyle = main;
            ctx.beginPath();
            ctx.ellipse(dir * r * 0.94, -r * 0.05, r * 0.26, r * 0.42, dir * 0.15, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#FFC2E2';
            ctx.beginPath();
            ctx.ellipse(dir * r * 0.92, -r * 0.05, r * 0.13, r * 0.24, dir * 0.15, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.fillStyle = '#FFE066';
        ctx.beginPath();
        ctx.ellipse(0, -r * 0.42, r * 0.08, r * 0.14, 0, 0, Math.PI * 2);
        ctx.fill();
        drawCuteEyesAndMouth(ctx, r, mood, blinking, { eyeYOffset: -r * 0.05 });
        // Curved cute mini trunk
        ctx.fillStyle = light;
        ctx.beginPath();
        ctx.moveTo(-r * 0.12, r * 0.12);
        ctx.quadraticCurveTo(0, r * 0.54, r * 0.24, r * 0.34);
        ctx.quadraticCurveTo(r * 0.12, r * 0.38, r * 0.1, r * 0.12);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
    } else if (colorId === 6) {
        // Mithu Emerald Parrot: curved bright crimson beak + feathery tuft!
        ctx.fillStyle = '#FF385C';
        ctx.beginPath();
        ctx.ellipse(0, -r * 0.98, r * 0.14, r * 0.24, 0.2, 0, Math.PI * 2);
        ctx.fill();
        drawCuteEyesAndMouth(ctx, r, mood, blinking, { beak: true });
    } else if (colorId === 7) {
        // Mystic Genie: wrapped golden-trimmed turban + ruby jewel!
        ctx.fillStyle = '#FFF5D6';
        ctx.beginPath();
        ctx.ellipse(0, -r * 0.72, r * 0.68, r * 0.32, 0, Math.PI, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FFB703';
        ctx.lineWidth = 1.8;
        ctx.stroke();
        ctx.fillStyle = '#FF2A5F';
        ctx.beginPath();
        ctx.arc(0, -r * 0.8, r * 0.14, 0, Math.PI * 2);
        ctx.fill();
        drawCuteEyesAndMouth(ctx, r, mood, blinking);
    } else if (colorId === 8) {
        // Sheru Royal Lion: golden fluffy scalloped mane ring + whiskers!
        ctx.fillStyle = '#FFB703';
        for (let i = 0; i < 10; i++) {
            const a = (Math.PI * 2 * i) / 10;
            ctx.beginPath();
            ctx.arc(Math.cos(a) * r * 0.88, Math.sin(a) * r * 0.88, r * 0.22, 0, Math.PI * 2);
            ctx.fill();
        }
        // Re-cover inner red lion face so mane frames it cleanly
        ctx.fillStyle = main;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.84, 0, Math.PI * 2);
        ctx.fill();
        drawCuteEyesAndMouth(ctx, r * 0.92, mood, blinking, { whiskers: true });
    } else if (colorId === 9) {
        // Bandar Monkey: side round ears + warm heart muzzle
        for (const dir of [-1, 1]) {
            ctx.fillStyle = main;
            ctx.beginPath();
            ctx.arc(dir * r * 0.86, -r * 0.08, r * 0.24, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#FFD9B3';
            ctx.beginPath();
            ctx.arc(dir * r * 0.86, -r * 0.08, r * 0.13, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.fillStyle = 'rgba(255, 224, 186, 0.88)';
        ctx.beginPath();
        ctx.ellipse(0, r * 0.24, r * 0.44, r * 0.28, 0, 0, Math.PI * 2);
        ctx.fill();
        drawCuteEyesAndMouth(ctx, r, mood, blinking);
    } else {
        // Mango Spirit: twin bright green leaf sprout + festive grin
        ctx.fillStyle = '#22C55E';
        ctx.beginPath();
        ctx.ellipse(-r * 0.2, -r * 0.98, r * 0.22, r * 0.12, -0.45, 0, Math.PI * 2);
        ctx.ellipse(r * 0.2, -r * 0.98, r * 0.22, r * 0.12, 0.45, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        drawCuteEyesAndMouth(ctx, r, mood, blinking);
    }
    ctx.restore();
}

/**
 * PACK 4: MONSTER BUDDIES (10 Goofy Animated Monster Archetypes — Horns, 3-Eyed Alien, Cyclops, Wings!)
 */
function drawMonster(ctx: CanvasRenderingContext2D, r: number, colorId: number, _main: string, light: string, dark: string, mood: CharacterMood, blinking: boolean): void {
    ctx.save();
    ctx.strokeStyle = dark;
    ctx.lineWidth = Math.max(1.2, r * 0.07);

    if (colorId === 5 || colorId === 8) {
        // Bat-Winged / Imp Monster side wings!
        ctx.fillStyle = dark;
        for (const dir of [-1, 1]) {
            ctx.beginPath();
            ctx.moveTo(dir * r * 0.82, -r * 0.1);
            ctx.lineTo(dir * r * 1.18, -r * 0.46);
            ctx.lineTo(dir * r * 1.05, r * 0.22);
            ctx.closePath();
            ctx.fill();
        }
    } else if (colorId === 6 || colorId === 10) {
        // 3-Eyed Alien Antennae
        ctx.strokeStyle = light;
        ctx.lineWidth = 1.8;
        for (const dir of [-1, 1]) {
            ctx.beginPath();
            ctx.moveTo(dir * r * 0.28, -r * 0.84);
            ctx.lineTo(dir * r * 0.46, -r * 1.12);
            ctx.stroke();
            ctx.fillStyle = '#FFE066';
            ctx.beginPath();
            ctx.arc(dir * r * 0.46, -r * 1.12, r * 0.11, 0, Math.PI * 2);
            ctx.fill();
        }
    } else {
        // Classic Curved Ivory Monster Horns
        for (const dir of [-1, 1]) {
            ctx.fillStyle = '#FFF5CC';
            ctx.beginPath();
            ctx.moveTo(dir * r * 0.34, -r * 0.78);
            ctx.quadraticCurveTo(dir * r * 0.78, -r * 1.12, dir * r * 0.72, -r * 0.56);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
        }
    }
    ctx.restore();

    // Cute spots on monster body
    ctx.fillStyle = `${light}66`;
    ctx.beginPath();
    ctx.arc(r * 0.5, -r * 0.34, r * 0.13, 0, Math.PI * 2);
    ctx.arc(-r * 0.52, r * 0.36, r * 0.1, 0, Math.PI * 2);
    ctx.fill();

    const isCyclops = colorId === 2 || colorId === 4 || colorId === 9;
    const isThreeEyed = colorId === 6 || colorId === 10;
    drawCuteEyesAndMouth(ctx, r, mood, blinking, {
        cheeks: false,
        oneEye: isCyclops,
        threeEyes: isThreeEyed,
        fang: true,
    });
}

export function isCharacterPackStyle(style: BallPackConfig['style']): boolean {
    return style === 'critters' || style === 'heroes' || style === 'desi' || style === 'monsters';
}

export function drawLivingCharacterOverlay(
    ctx: CanvasRenderingContext2D,
    radius: number,
    colorId: number,
    style: BallPackConfig['style'],
    main: string,
    light: string,
    dark: string,
    mood: CharacterMood,
    now: number
): void {
    const blinkCycle = (now + colorId * 730) % 3400;
    const blinking = mood === 'idle' && blinkCycle > 3240;

    if (style === 'critters') {
        drawCritter(ctx, radius, colorId, main, light, dark, mood, blinking);
    } else if (style === 'heroes') {
        drawChibiHero(ctx, radius, colorId, main, light, dark, mood, blinking);
    } else if (style === 'desi') {
        drawDesiLegend(ctx, radius, colorId, main, light, dark, mood, blinking);
    } else if (style === 'monsters') {
        drawMonster(ctx, radius, colorId, main, light, dark, mood, blinking);
    }
}
