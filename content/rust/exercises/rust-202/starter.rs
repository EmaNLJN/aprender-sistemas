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
        todo!("revisar las fichas y decidir si hay que seguir");
        cajon = siguiente[cajon];
    }
    (encontradas, abiertos)
}