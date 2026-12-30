fn cuantas_piezas(anillo: &[u32], puertas: &[(usize, usize)], permiso: &[u32]) -> usize {
    let mut salidas = vec![Vec::new(); anillo.len()];
    for (puerta, &(desde, hasta)) in puertas.iter().enumerate() {
        if anillo[desde] <= permiso[puerta] {
            salidas[desde].push(hasta);
        }
    }
    let mut visitada = vec![false; anillo.len()];
    visitada[0] = true;
    let mut por_recorrer = vec![0];
    let mut cuantas = 1;
    while let Some(pieza) = por_recorrer.pop() {
        for &vecina in &salidas[pieza] {
            if !visitada[vecina] {
                visitada[vecina] = true;
                por_recorrer.push(vecina);
                cuantas += 1;
            }
        }
    }
    cuantas
}
