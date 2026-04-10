import { useState, useEffect } from "react";
import { FlatList, StyleSheet, View } from "react-native";
import {
  Appbar,
  Button,
  List,
  PaperProvider,
  Switch,
  Text,
  MD3LightTheme as DefaultTheme,
} from "react-native-paper";
import myColors from "./assets/colors.json";
import myColorsDark from "./assets/colorsDark.json";
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';

import * as SQLite from 'expo-sqlite';

const db = SQLite.openDatabaseSync('banco.sqlite');

const SQL_CREATE_ENTRIES = `
  CREATE TABLE IF NOT EXISTS localizacoes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    latitude REAL,
    longitude REAL,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
  );
`;


export default function App() {
  const [isSwitchOn, setIsSwitchOn] = useState(false); // variável para controle do darkMode
  const [isLoading, setIsLoading] = useState(false); // variável para controle do loading do button
  const [locations, setLocations] = useState(null); // variável para armazenar as localizações

  // Carrega tema default da lib RN PAPER com customização das cores. Para customizar o tema, veja:
  // https://callstack.github.io/react-native-paper/docs/guides/theming/#creating-dynamic-theme-colors
  const [theme, setTheme] = useState({
    ...DefaultTheme,
    myOwnProperty: true,
    colors: myColors.colors,
  });

  // load darkMode from AsyncStorage
  async function loadDarkMode() {
    try {
      const savedDarkMode = await AsyncStorage.getItem('@darkMode');
      if (savedDarkMode !== null) {
        // Converte de volta para booleano e atualiza o estado
        setIsSwitchOn(JSON.parse(savedDarkMode));
      }
    } catch (e) {
      console.error("Erro ao carregar darkMode:", e);
    }
  }

  // darkMode switch event
  async function onToggleSwitch() {
    const newValue = !isSwitchOn;
    setIsSwitchOn(newValue);
    try {
      // Salva o valor como string ('true' ou 'false')
      await AsyncStorage.setItem('@darkMode', JSON.stringify(newValue));
    } catch (e) {
      console.error("Erro ao salvar darkMode:", e);
    }
  }

  // get location (bottao capturar localização)
  async function getLocation() {
    setIsLoading(true);

    try {
      let { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        alert('Permissão negada!');
        setIsLoading(false);
        return;
      }

      // Captura a posição real
      let location = await Location.getCurrentPositionAsync({});
      const { latitude, longitude } = location.coords;

      // INSERÇÃO NO BANCO DE DADOS
      db.withTransactionSync(() => {
        db.runSync(
          "INSERT INTO localizacoes (latitude, longitude) VALUES (?, ?)",
          [latitude, longitude]
        );
      });

      alert("Localização salva com sucesso!");

      // Recarrega a lista para mostrar o novo item na FlatList
      loadLocations();

    } catch (error) {
      console.error(error);
    } finally {
      setIsLoading(false);
    }
  }

  // load locations from db sqlite - faz a leitura das localizações salvas no banco de dados
  async function loadLocations() {
    setIsLoading(true);
    try {
      const allRows = db.getAllSync("SELECT * FROM localizacoes ORDER BY id DESC");
      setLocations(allRows);
    } catch (error) {
      console.error("Erro ao ler banco:", error);
    } finally {
      setIsLoading(false);
    }
  }

  // UseEffect para carregar o darkMode e as localizações salvas no banco de dados
  useEffect(() => {
    db.withTransactionSync(() => {
      db.execSync(SQL_CREATE_ENTRIES);
    });
    loadDarkMode();
    loadLocations();
  }, []);

  // Efetiva a alteração do tema dark/light quando a variável isSwitchOn é alterada
  // É executado sempre que a variável isSwitchOn é alterada
  useEffect(() => {
    if (isSwitchOn) {
      setTheme({ ...theme, colors: myColorsDark.colors });
    } else {
      setTheme({ ...theme, colors: myColors.colors });
    }
  }, [isSwitchOn]);

  return (
    <PaperProvider theme={theme}>
      <Appbar.Header>
        <Appbar.Content title="My Location BASE" />
      </Appbar.Header>
      <View style={{ backgroundColor: theme.colors.background }}>
        <View style={styles.containerDarkMode}>
          <Text>Dark Mode</Text>
          <Switch value={isSwitchOn} onValueChange={onToggleSwitch} />
        </View>
        <Button
          style={styles.containerButton}
          icon="map"
          mode="contained"
          loading={isLoading}
          onPress={() => getLocation()}
        >
          Capturar localização
        </Button>

        <FlatList
          style={styles.containerList}
          data={locations}
          renderItem={({ item }) => (
            <List.Item
              title={`Localização ${item.id}`}
              description={`Latitude: ${item.latitude} | Longitude: ${item.longitude}`}
            ></List.Item>
          )}
        ></FlatList>
      </View>
    </PaperProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
  },
  containerDarkMode: {
    margin: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  containerButton: {
    margin: 10,
  },
  containerList: {
    margin: 10,
    height: "100%",
  },
});
