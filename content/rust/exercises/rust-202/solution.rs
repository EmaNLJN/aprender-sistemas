fn entre(
    cajones: &[Vec<i32>],
    siguiente: &[usize],
    primero: usize,
    desde: i32,
    hasta: i32,
) -> (Vec<i32>, usize) {
    let mut encontradas: Vec<i32> = Vec::new();
    let mut abiertos = 0;
    let mut cajon = primero;
    let mut hay_mas = true;
    // Nunca abre más cajones de los que hay.
    while hay_mas && abiertos < cajones.len() {
        abiertos = abiertos + 1;
        let fichas = &cajones[cajon];
        let ultima = fichas[fichas.len() - 1];
        for i in 0..fichas.len() {
            if fichas[i] >= desde && fichas[i] <= hasta {
                encontradas.push(fichas[i]);
            }
        }
        hay_mas = ultima < hasta && siguiente[cajon] != 0;
        cajon = siguiente[cajon];
    }
    (encontradas, abiertos)
}