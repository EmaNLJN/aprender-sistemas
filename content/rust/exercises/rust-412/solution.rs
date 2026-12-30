fn cuantos_cajones(fichas: &[u32], capacidad: usize) -> usize {
    let mut cajones: Vec<Vec<u32>> = vec![Vec::new()];
    for &ficha in fichas {
        let empiezan_antes = cajones.partition_point(|cajon| cajon.first().is_some_and(|&primera| primera <= ficha));
        let elegido = empiezan_antes.saturating_sub(1);
        let Err(lugar) = cajones[elegido].binary_search(&ficha) else {
            continue;
        };
        cajones[elegido].insert(lugar, ficha);
        if cajones[elegido].len() > capacidad {
            let mitad = cajones[elegido].len() / 2;
            let segundo = cajones[elegido].split_off(mitad);
            cajones.insert(elegido + 1, segundo);
        }
    }
    cajones.len()
}
