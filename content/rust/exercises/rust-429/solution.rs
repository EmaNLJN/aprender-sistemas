fn pedidos_buenos(zonas: &[(u32, u32)], pedidos: &[(u32, u32)]) -> usize {
    let mut tramos: Vec<(u64, u64)> = Vec::new();
    for &(empieza, termina) in zonas {
        match tramos.last_mut() {
            Some(tramo) if tramo.1 == u64::from(empieza) => tramo.1 = u64::from(termina),
            _ => tramos.push((u64::from(empieza), u64::from(termina))),
        }
    }
    let mut aceptados = 0;
    for &(desde, cuantos) in pedidos {
        let desde = u64::from(desde);
        let hasta = desde + u64::from(cuantos);
        let anteriores = tramos.partition_point(|tramo| tramo.0 <= desde);
        if cuantos == 0 || (anteriores > 0 && hasta <= tramos[anteriores - 1].1) {
            aceptados += 1;
        }
    }
    aceptados
}
