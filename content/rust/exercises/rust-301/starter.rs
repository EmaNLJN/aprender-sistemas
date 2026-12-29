fn agregar(tablas: &mut Vec<[usize; 4]>, direccion: usize, marco: usize) {
    let mut actual = 0;
    for corrimiento in [8, 6] {
        todo!("crear la que falte, y seguir");
    }
    tablas[actual][direccion >> 4 & 3] = marco;
}