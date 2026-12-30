// Entrega las alturas ordenadas de menor a mayor, y cuántas veces una más alta estaba delante.
fn ordenar_y_contar(alturas: &[u32]) -> (Vec<u32>, u64) {
    if alturas.len() < 2 {
        return (alturas.to_vec(), 0);
    }
    let (adelante, atras) = alturas.split_at(alturas.len() / 2);
    let (adelante, tapan_adelante) = ordenar_y_contar(adelante);
    let (atras, tapan_atras) = ordenar_y_contar(atras);
    let mut tapan = tapan_adelante + tapan_atras;
    let mut juntas = Vec::with_capacity(alturas.len());
    let mut i = 0;
    for &altura in &atras {
        while i < adelante.len() && adelante[i] <= altura {
            juntas.push(adelante[i]);
            i += 1;
        }
        // Las que quedan de la mitad de adelante son todas más altas.
        tapan += (adelante.len() - i) as u64;
        juntas.push(altura);
    }
    juntas.extend_from_slice(&adelante[i..]);
    (juntas, tapan)
}

fn cuantos_tapan(alturas: &[u32]) -> u64 {
    ordenar_y_contar(alturas).1
}
