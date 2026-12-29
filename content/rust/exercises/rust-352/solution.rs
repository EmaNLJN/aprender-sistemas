fn cajas(precios: &[i32], por_caja: usize) -> Vec<i32> {
    let mut totales = vec![];
    for caja in precios.chunks(por_caja) {
        let mut suma = 0;
        for precio in caja {
            suma = suma + *precio;
        }
        totales.push(suma);
    }
    totales.sort();
    totales.reverse();
    totales
}