fn juntar(izquierda: u32, derecha: u32) -> u32 {
    (izquierda * 31 + derecha) % 1009
}

fn suma_de_raices(pedazos: &[u32], cambios: &[(usize, u32)]) -> u64 {
    let primer_pedazo = pedazos.len() - 1;
    let mut arbol = vec![0; primer_pedazo + pedazos.len()];
    arbol[primer_pedazo..].copy_from_slice(pedazos);
    for lugar in (0..primer_pedazo).rev() {
        arbol[lugar] = juntar(arbol[2 * lugar + 1], arbol[2 * lugar + 2]);
    }

    let mut suma = 0;
    for &(pedazo, numero) in cambios {
        let mut lugar = primer_pedazo + pedazo;
        arbol[lugar] = numero;
        while lugar > 0 {
            lugar = (lugar - 1) / 2;
            arbol[lugar] = juntar(arbol[2 * lugar + 1], arbol[2 * lugar + 2]);
        }
        suma += u64::from(arbol[0]);
    }
    suma
}
