fn agregar(tablas: &mut Vec<[usize; 4]>, direccion: usize, marco: usize) {
    let mut actual = 0;
    for corrimiento in [8, 6] {
        let renglon = direccion >> corrimiento & 3;
        if tablas[actual][renglon] == 0 {
            tablas[actual][renglon] = tablas.len();
            tablas.push([0; 4]);
        }
        actual = tablas[actual][renglon];
    }
    tablas[actual][direccion >> 4 & 3] = marco;
}