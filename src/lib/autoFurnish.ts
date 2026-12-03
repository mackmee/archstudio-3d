import { Room, Wall, Opening, PlacedFurniture } from '@/types/floorplan';
import { getFurnitureCatalogItem } from '@/data/furniture';

/**
 * Intelligent Room Auto-Furnishing & Auto-Decor Engine:
 * Analyzes room labels, walls, and window openings, placing starter furniture,
 * window curtains, corner potted plants, and framed wall art with natural spacing.
 * All placed items are 100% editable.
 */
export function autoFurnishFloorplan(
  rooms: Room[],
  walls: Wall[],
  existingFurniture: PlacedFurniture[] = [],
  openings: Opening[] = []
): { newFurniture: PlacedFurniture[]; addedCount: number } {
  const result: PlacedFurniture[] = [...existingFurniture];
  let addedCount = 0;

  rooms.forEach((room) => {
    // Check if this room already has furniture inside / close to it
    const hasExisting = existingFurniture.some((f) => {
      const dist = Math.hypot(f.position[0] - room.x, f.position[2] - room.y);
      return dist < 2.0;
    });

    if (hasExisting) return;

    const name = room.name.toLowerCase();

    // 1. BEDROOM (Yotoqxona / Спальня)
    if (
      name.includes('yotoq') ||
      name.includes('спальн') ||
      name.includes('bed') ||
      name.includes('dam olish')
    ) {
      // Queen Bed
      const bedItem = getFurnitureCatalogItem('furn_bed_queen');
      result.push({
        id: `furn_auto_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        catalogId: bedItem.id,
        name: bedItem.name,
        position: [Number(room.x.toFixed(3)), 0, Number((room.y - 0.35).toFixed(3))],
        rotationY: 0,
        scale: 1.0,
        color: bedItem.defaultColor,
        price: bedItem.price,
      });
      addedCount++;

      // Nightstand on right of bed
      const nightItem = getFurnitureCatalogItem('furn_nightstand');
      result.push({
        id: `furn_auto_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        catalogId: nightItem.id,
        name: nightItem.name,
        position: [Number((room.x + 1.25).toFixed(3)), 0, Number((room.y - 0.35).toFixed(3))],
        rotationY: 0,
        scale: 1.0,
        color: nightItem.defaultColor,
        price: nightItem.price,
      });
      addedCount++;

      // Modular Wardrobe
      const wardItem = getFurnitureCatalogItem('furn_wardrobe');
      result.push({
        id: `furn_auto_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        catalogId: wardItem.id,
        name: wardItem.name,
        position: [Number((room.x - 1.2).toFixed(3)), 0, Number((room.y + 0.8).toFixed(3))],
        rotationY: Math.PI / 2,
        scale: 1.0,
        color: wardItem.defaultColor,
        price: wardItem.price,
      });
      addedCount++;
    }

    // 2. KIDS / STUDY (Bolalar xonasi / Детская / Kabinet)
    else if (
      name.includes('bola') ||
      name.includes('детск') ||
      name.includes('kid') ||
      name.includes('child') ||
      name.includes('kabinet') ||
      name.includes('ish') ||
      name.includes('dars')
    ) {
      // Modern Study Desk & Chair
      const deskItem = getFurnitureCatalogItem('furn_desk');
      result.push({
        id: `furn_auto_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        catalogId: deskItem.id,
        name: deskItem.name,
        position: [Number(room.x.toFixed(3)), 0, Number((room.y - 0.4).toFixed(3))],
        rotationY: 0,
        scale: 1.0,
        color: deskItem.defaultColor,
        price: deskItem.price,
      });
      addedCount++;

      // Wardrobe / Storage
      const wardItem = getFurnitureCatalogItem('furn_wardrobe');
      result.push({
        id: `furn_auto_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        catalogId: wardItem.id,
        name: wardItem.name,
        position: [Number((room.x - 1.1).toFixed(3)), 0, Number((room.y + 0.7).toFixed(3))],
        rotationY: Math.PI / 2,
        scale: 0.9,
        color: wardItem.defaultColor,
        price: wardItem.price,
      });
      addedCount++;
    }

    // 3. LIVING ROOM (Mehmonxona / Гостиная / Zal)
    else if (
      name.includes('mehmon') ||
      name.includes('гостин') ||
      name.includes('living') ||
      name.includes('zal') ||
      name.includes('hall') ||
      name.includes('salon')
    ) {
      // 3-Seater Sofa
      const sofaItem = getFurnitureCatalogItem('furn_sofa_3seater');
      result.push({
        id: `furn_auto_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        catalogId: sofaItem.id,
        name: sofaItem.name,
        position: [Number(room.x.toFixed(3)), 0, Number((room.y + 0.8).toFixed(3))],
        rotationY: 0,
        scale: 1.0,
        color: sofaItem.defaultColor,
        price: sofaItem.price,
      });
      addedCount++;

      // Coffee Table
      const coffeeItem = getFurnitureCatalogItem('furn_coffee_table');
      result.push({
        id: `furn_auto_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        catalogId: coffeeItem.id,
        name: coffeeItem.name,
        position: [Number(room.x.toFixed(3)), 0, Number((room.y - 0.1).toFixed(3))],
        rotationY: 0,
        scale: 1.0,
        color: coffeeItem.defaultColor,
        price: coffeeItem.price,
      });
      addedCount++;

      // Media Console & TV
      const tvItem = getFurnitureCatalogItem('furn_tv_console');
      result.push({
        id: `furn_auto_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        catalogId: tvItem.id,
        name: tvItem.name,
        position: [Number(room.x.toFixed(3)), 0, Number((room.y - 1.35).toFixed(3))],
        rotationY: Math.PI,
        scale: 1.0,
        color: tvItem.defaultColor,
        price: tvItem.price,
      });
      addedCount++;

      // Potted Plant
      const plantItem = getFurnitureCatalogItem('furn_potted_plant');
      result.push({
        id: `furn_auto_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        catalogId: plantItem.id,
        name: plantItem.name,
        position: [Number((room.x + 1.5).toFixed(3)), 0, Number((room.y + 0.8).toFixed(3))],
        rotationY: 0,
        scale: 1.0,
        color: plantItem.defaultColor,
        price: plantItem.price,
      });
      addedCount++;
    }

    // 4. KITCHEN & DINING (Oshxona / Кухня / Столовая)
    else if (
      name.includes('oshxona') ||
      name.includes('кухн') ||
      name.includes('kitchen') ||
      name.includes('dining') ||
      name.includes('ovqat')
    ) {
      // Dining Table & Chairs
      const diningItem = getFurnitureCatalogItem('furn_dining_set');
      result.push({
        id: `furn_auto_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        catalogId: diningItem.id,
        name: diningItem.name,
        position: [Number(room.x.toFixed(3)), 0, Number(room.y.toFixed(3))],
        rotationY: 0,
        scale: 1.0,
        color: diningItem.defaultColor,
        price: diningItem.price,
      });
      addedCount++;

      // Kitchen Island / Counter
      const islandItem = getFurnitureCatalogItem('furn_kitchen_island');
      result.push({
        id: `furn_auto_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        catalogId: islandItem.id,
        name: islandItem.name,
        position: [Number(room.x.toFixed(3)), 0, Number((room.y - 1.3).toFixed(3))],
        rotationY: 0,
        scale: 1.0,
        color: islandItem.defaultColor,
        price: islandItem.price,
      });
      addedCount++;
    }

    // 5. BATHROOM & SANITARY (Hammom / Ванная / Hojatxona / Санузел)
    else if (
      name.includes('hammom') ||
      name.includes('vann') ||
      name.includes('bath') ||
      name.includes('wc') ||
      name.includes('hojat') ||
      name.includes('tualet') ||
      name.includes('сануз') ||
      name.includes('душ')
    ) {
      // Bathtub
      const bathItem = getFurnitureCatalogItem('furn_bathtub');
      result.push({
        id: `furn_auto_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        catalogId: bathItem.id,
        name: bathItem.name,
        position: [Number(room.x.toFixed(3)), 0, Number((room.y - 0.3).toFixed(3))],
        rotationY: 0,
        scale: 1.0,
        color: bathItem.defaultColor,
        price: bathItem.price,
      });
      addedCount++;

      // Wall-Hung Toilet
      const toiletItem = getFurnitureCatalogItem('furn_toilet');
      result.push({
        id: `furn_auto_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        catalogId: toiletItem.id,
        name: toiletItem.name,
        position: [Number((room.x + 0.75).toFixed(3)), 0, Number((room.y + 0.45).toFixed(3))],
        rotationY: 0,
        scale: 1.0,
        color: toiletItem.defaultColor,
        price: toiletItem.price,
      });
      addedCount++;
    }

    // 6. HALLWAY / CORRIDOR (Dahliz / Yo‘lak / Прихожая / Коридор)
    else if (
      name.includes('dahliz') ||
      name.includes('yo‘lak') ||
      name.includes('yolak') ||
      name.includes('прихож') ||
      name.includes('коридор') ||
      name.includes('entry')
    ) {
      // Entry Wardrobe
      const wardItem = getFurnitureCatalogItem('furn_wardrobe');
      result.push({
        id: `furn_auto_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        catalogId: wardItem.id,
        name: wardItem.name,
        position: [Number(room.x.toFixed(3)), 0, Number(room.y.toFixed(3))],
        rotationY: 0,
        scale: 0.9,
        color: wardItem.defaultColor,
        price: wardItem.price,
      });
      addedCount++;
    }
  });

  // =========================================================================
  // AUTO-DECOR PASS 1: Hang Pleated Curtains Over Exterior Windows
  // =========================================================================
  if (openings.length > 0 && walls.length > 0) {
    // Compute apartment center so curtains offset inward toward room interior
    let sumX = 0;
    let sumY = 0;
    let ptCount = 0;
    walls.forEach((w) => {
      sumX += w.start.x + w.end.x;
      sumY += w.start.y + w.end.y;
      ptCount += 2;
    });
    const planCenterX = ptCount > 0 ? sumX / ptCount : 0;
    const planCenterY = ptCount > 0 ? sumY / ptCount : 0;

    const curtainItem = getFurnitureCatalogItem('furn_curtains_pleated');

    openings
      .filter((op) => op.type === 'window' && op.width >= 0.9)
      .forEach((win) => {
        const wall = walls.find((w) => w.id === win.wallId);
        if (!wall) return;

        const dx = wall.end.x - wall.start.x;
        const dy = wall.end.y - wall.start.y;
        const len = Math.hypot(dx, dy);
        if (len < 0.5) return;

        const wx = wall.start.x + dx * win.positionRatio;
        const wy = wall.start.y + dy * win.positionRatio;

        // Unit normal pointing toward apartment interior
        let nx = -dy / len;
        let ny = dx / len;
        const toCenterX = planCenterX - wx;
        const toCenterY = planCenterY - wy;
        if (nx * toCenterX + ny * toCenterY < 0) {
          nx = -nx;
          ny = -ny;
        }

        const offsetDist = (wall.thickness || 0.2) / 2 + 0.1;
        const cx = wx + nx * offsetDist;
        const cy = wy + ny * offsetDist;

        // Skip if curtains already exist near this window
        const hasCurtain = result.some(
          (f) =>
            (f.catalogId === 'furn_curtains_pleated' || f.catalogId === 'furn_curtain') &&
            Math.hypot(f.position[0] - cx, f.position[2] - cy) < 1.1
        );
        if (hasCurtain) return;

        const wallAngle = Math.atan2(dy, dx);
        const curtainScale = Number(Math.max(0.75, Math.min(1.25, win.width / 1.65)).toFixed(2));

        result.push({
          id: `furn_auto_curtain_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          catalogId: curtainItem.id,
          name: curtainItem.name,
          position: [Number(cx.toFixed(3)), 0, Number(cy.toFixed(3))],
          rotationY: Number((-wallAngle).toFixed(3)),
          scale: curtainScale,
          color: curtainItem.defaultColor,
          price: curtainItem.price,
        });
        addedCount++;
      });
  }

  // =========================================================================
  // AUTO-DECOR PASS 2: Corner Potted Plants & Framed Wall Art in Living/Bedrooms
  // =========================================================================
  const plantItem = getFurnitureCatalogItem('furn_potted_plant');
  const artItem = getFurnitureCatalogItem('furn_wall_art');

  rooms.forEach((room) => {
    const name = room.name.toLowerCase();
    const isLiving =
      name.includes('mehmon') ||
      name.includes('zal') ||
      name.includes('living') ||
      name.includes('гостин') ||
      name.includes('зал') ||
      name.includes('studi');
    const isBedroom =
      name.includes('yotoq') ||
      name.includes('спальн') ||
      name.includes('bed') ||
      name.includes('dam olish');

    if (!isLiving && !isBedroom) return;

    // 1. Place Potted Plant in room corner if room doesn't have one yet
    const hasPlant = result.some(
      (f) =>
        (f.catalogId === 'furn_potted_plant' || f.catalogId === 'furn_plant') &&
        Math.hypot(f.position[0] - room.x, f.position[2] - room.y) < 3.0
    );
    if (!hasPlant) {
      const px = room.x + (isLiving ? 1.55 : -1.25);
      const pz = room.y + (isLiving ? -1.15 : 1.05);
      result.push({
        id: `furn_auto_plant_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        catalogId: plantItem.id,
        name: plantItem.name,
        position: [Number(px.toFixed(3)), 0, Number(pz.toFixed(3))],
        rotationY: 0,
        scale: 1.0,
        color: plantItem.defaultColor,
        price: plantItem.price,
      });
      addedCount++;
    }

    // 2. Place Framed Wall Art in Living Room if none exists nearby
    if (isLiving) {
      const hasArt = result.some(
        (f) =>
          f.catalogId === 'furn_wall_art' &&
          Math.hypot(f.position[0] - room.x, f.position[2] - room.y) < 3.5
      );
      if (!hasArt && walls.length > 0) {
        // Find nearest solid wall segment close to the room center without openings
        let bestWall: Wall | null = null;
        let bestDist = Infinity;
        for (const w of walls) {
          const wLen = Math.hypot(w.end.x - w.start.x, w.end.y - w.start.y);
          if (wLen < 1.8) continue;
          const hasOp = openings.some((o) => o.wallId === w.id);
          if (hasOp) continue;
          const mx = (w.start.x + w.end.x) / 2;
          const my = (w.start.y + w.end.y) / 2;
          const d = Math.hypot(mx - room.x, my - room.y);
          if (d < 3.6 && d < bestDist) {
            bestDist = d;
            bestWall = w;
          }
        }

        if (bestWall) {
          const dx = bestWall.end.x - bestWall.start.x;
          const dy = bestWall.end.y - bestWall.start.y;
          const len = Math.hypot(dx, dy);
          const mx = (bestWall.start.x + bestWall.end.x) / 2;
          const my = (bestWall.start.y + bestWall.end.y) / 2;
          let nx = -dy / len;
          let ny = dx / len;
          if (nx * (room.x - mx) + ny * (room.y - my) < 0) {
            nx = -nx;
            ny = -ny;
          }
          const wallOff = (bestWall.thickness || 0.15) / 2 + 0.04;
          const ax = mx + nx * wallOff;
          const ay = my + ny * wallOff;
          const rotY = Math.atan2(nx, ny);

          result.push({
            id: `furn_auto_art_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            catalogId: artItem.id,
            name: artItem.name,
            position: [Number(ax.toFixed(3)), 0, Number(ay.toFixed(3))],
            rotationY: Number(rotY.toFixed(3)),
            scale: 1.0,
            color: artItem.defaultColor,
            price: artItem.price,
          });
          addedCount++;
        }
      }
    }
  });

  return { newFurniture: result, addedCount };
}
