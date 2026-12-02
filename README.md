# Generador de Mazmorras Procedimentales

## Algoritmo elegido: BSP (Binary Space Partitioning)

**Elección: BSP + pasillos en L + aristas extra (loops).**

### Por qué BSP y no las alternativas

| Opción | Problema para este enunciado |
|---|---|
| **Agentes excavadores** (random walkers que excavan) | Forma orgánica y divertida, pero las salas son implícitas (ensanchamientos del túnel), se solapan sin control y el grafo de conectividad hay que inferirlo a posteriori. Garantizar "todas las salas alcanzables" exige reparación posterior. |
| **Autómatas celulares** (cuevas 45xxx / smoothing) | Genera cavernas orgánicas muy bonitas, pero no hay concepto de "sala" discreta: el resultado es una sola cueva amorfa. Colocar llaves/puertas con orden de progresión es casi imposible sin segmentación adicional. |
| **BSP (elegido)** | Particiona el mapa en rectángulos disjuntos → cada hoja contiene exactamente una sala sin solapes. La propia jerarquía del árbol da un grafo conexo por construcción (cada nodo interno conecta sus dos hijos). Ideal para: grafo explícito, conectividad garantizada y progresión llave→puerta sobre el árbol BFS. |

### Cómo garantiza conectividad
1. Cada nodo interno del árbol BSP conecta sus subárboles izquierdo/derecho con un pasillo en L → el grafo resultante contiene al árbol de partición, que es conexo por definición.
2. Las aristas extra (loops) solo añaden ciclos, nunca desconectan.
3. Tras generar, se verifica con **BFS desde la entrada** sobre el grafo de salas **y** con flood-fill sobre la rejilla de tiles. La vista muestra `n/n salas alcanzables`. Si fallase (no debería), se regeneraría la conexión.

### Llaves y puertas con orden de progresión
1. BFS desde la entrada → distancia y padre de cada sala.
2. Camino crítico = ruta entrada → sala más lejana.
3. Se colocan `K` puertas repartidas sobre ese camino.
4. La llave `i` se coloca en una sala del camino **anterior** a su puerta (o en una rama lateral con distancia menor), de modo que siempre es recogible antes de llegar a la puerta que abre. Verificado por `keyDist < doorDist`.

### Semilla reproducible
`xmur3(seed) → mulberry32`. Toda aleatoriedad (splits, salas, pasillos, puertas, llaves) consume ese único RNG. Misma semilla + mismos parámetros = misma mazmorra.

## Uso
Abrir `index.html` en el navegador (no requiere servidor ni dependencias).
- Escribir semilla → **Regenerar**. **Aleatoria** genera una nueva.
- Deslizadores: profundidad BSP, nº de llaves, pasillos extra.
- Capas: ver grafo sobre el mapa, ver IDs, ver grafo abstracto por niveles de BFS.
- El panel derecho muestra verificación BFS, flood-fill y orden de progresión llave→puerta.
