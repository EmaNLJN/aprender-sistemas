use std::thread;

fn votos_de(urnas: &[Vec<&str>], nombre: &str) -> usize {
    thread::scope(|sala| {
        let mut manijas = vec![];
        for urna in urnas {
            manijas.push(sala.spawn(move || urna.iter().filter(|voto| **voto == nombre).count()));
        }
        let mut total = 0;
        for manija in manijas {
            total = total + manija.join().unwrap();
        }
        total
    })
}