'use strict';

(function () {

    angular.module('ec2016', [
        'app.partials',
        'ui.router',
        //'ui.bootstrap', // some parts of uib conflict with ngStrap. include only needed parts of uib
        //'ui.bootstrap.modal',
        //'template/modal/backdrop.html',
        //'template/modal/window.html',
        'mgcrea.ngStrap',
        'ngCookies',
        'ngAnimate',
        'ngSanitize',
        'pascalprecht.translate'
    ]).config(["$urlRouterProvider", function ($urlRouterProvider) {
        $urlRouterProvider.rule(function ($injector, $location) {
            var path;
            path = $location.path();
            if (path[path.length - 1] === '/') {
                return path.substr(0, path.length - 1);
            }
        }).otherwise('/');
    }]).run(["$rootScope", "$filter", "$window", "$translate", function ($rootScope, $filter, $window, $translate) {
        $rootScope.pageTitle = '';

        $rootScope.isLoading = true;
        $rootScope.screenWidth = $window.screen.width;
        $rootScope.translate = function (key) {
            return $filter('translate')(key);
        };
        $rootScope.$on('$stateChangeStart', function() {
            $window.scrollTo(0,0);
        });

        $rootScope.getLanguage = function() {
            return $translate.use();
        };
        $rootScope.$on('$locationChangeSuccess', function (event, args) {
            $rootScope.isLoading = false;
        });
        $rootScope.$on('$translateChangeSuccess', function (event, data) {// ON LANGUAGE CHANGED
            $rootScope.pageTitle = $translate.instant('SITE_TITLE');
        });
        $(document).ready(function () {
            $translate('SITE_TITLE').then(function (translation) {
                    $rootScope.pageTitle = translation;
                },
                function () {
                    $rootScope.pageTitle = 'Carrom Eurocup 2026 Prague';
                });
          $(".navbar-nav li a").click(function(event) {
            $(".navbar-collapse").collapse('hide');
          });
        });
    }]);
})();
'use strict';

(function () {

    angular.module('ec2016')
        .config(["$translateProvider", function ($translateProvider) {
            $translateProvider.useLocalStorage();
            $translateProvider.useSanitizeValueStrategy('sanitizeParameters');
            $translateProvider.useStaticFilesLoader({
                prefix: 'languages/',
                suffix: '.json'
            });
            $translateProvider.registerAvailableLanguageKeys(['en', 'cs'], {
                'cs*': 'cs',
                '*': 'en'
            });
            $translateProvider.determinePreferredLanguage();
        }]);
})();
'use strict';

(function () {

    angular.module('ec2016')
        .directive('popover', function () {
            return {
                restrict: 'E',
                template: function (element, attr) {
                    return '<i class="fa fa-info-circle pull-left text-' + attr.type + ' pointer"' +
                                'data-template-url="views/templates/inc/' + attr.template + '.html"' +
                                'data-trigger="hover"' +
                                'data-animation="am-flip-x"' +
                                'data-placement="right"' +
                                'bs-popover="popover"></i>';
                },
                controller: ["$scope", "$element", "$attrs", function ($scope, $element, $attrs) {

                }]
            };
        });
})();

'use strict';

(function () {
    angular.module('ec2016')
        .filter('orderBySurname', ["$filter", function ($filter) {
            return function (list) {
                return $filter('orderBy')(list, function(name) {
                    name = $('<p>' + name + '</p>').text().trim(); // strip html
                    var split = name.split(' ');
                    if (split.length > 1) {
                        return split[split.length - 1];
                    }
                    return name;
                });
            };
        }])
        .filter('orderByCountry', ["$filter", function ($filter) {
            return function (list) {
                return $filter('localeCompareString')(list, function (panel) {
                    return $filter('translate')(panel.country);
                });
            };
        }]).filter('localeCompareString', function () {
            return function (items, fn) {
                items.sort(function (a, b) {
                    return fn(a).localeCompare(fn(b));
                });
            return items;
        };
    });
})();

'use strict';
angular.module("ngLocale", [], ["$provide", function($provide) {
var PLURAL_CATEGORY = {ZERO: "zero", ONE: "one", TWO: "two", FEW: "few", MANY: "many", OTHER: "other"};
function getDecimals(n) {
  n = n + '';
  var i = n.indexOf('.');
  return (i == -1) ? 0 : n.length - i - 1;
}

function getVF(n, opt_precision) {
  var v = opt_precision;

  if (undefined === v) {
    v = Math.min(getDecimals(n), 3);
  }

  var base = Math.pow(10, v);
  var f = ((n * base) | 0) % base;
  return {v: v, f: f};
}

$provide.value("$locale", {
  "DATETIME_FORMATS": {
    "AMPMS": [
      "dopoledne",
      "odpoledne"
    ],
    "DAY": [
      "ned\u011ble",
      "pond\u011bl\u00ed",
      "\u00fater\u00fd",
      "st\u0159eda",
      "\u010dtvrtek",
      "p\u00e1tek",
      "sobota"
    ],
    "ERANAMES": [
      "p\u0159. n. l.",
      "n. l."
    ],
    "ERAS": [
      "p\u0159. n. l.",
      "n. l."
    ],
    "FIRSTDAYOFWEEK": 0,
    "MONTH": [
      "ledna",
      "\u00fanora",
      "b\u0159ezna",
      "dubna",
      "kv\u011btna",
      "\u010dervna",
      "\u010dervence",
      "srpna",
      "z\u00e1\u0159\u00ed",
      "\u0159\u00edjna",
      "listopadu",
      "prosince"
    ],
    "SHORTDAY": [
      "ne",
      "po",
      "\u00fat",
      "st",
      "\u010dt",
      "p\u00e1",
      "so"
    ],
    "SHORTMONTH": [
      "led",
      "\u00fano",
      "b\u0159e",
      "dub",
      "kv\u011b",
      "\u010dvn",
      "\u010dvc",
      "srp",
      "z\u00e1\u0159",
      "\u0159\u00edj",
      "lis",
      "pro"
    ],
    "STANDALONEMONTH": [
      "leden",
      "\u00fanor",
      "b\u0159ezen",
      "duben",
      "kv\u011bten",
      "\u010derven",
      "\u010dervenec",
      "srpen",
      "z\u00e1\u0159\u00ed",
      "\u0159\u00edjen",
      "listopad",
      "prosinec"
    ],
    "WEEKENDRANGE": [
      5,
      6
    ],
    "fullDate": "EEEE d. MMMM y",
    "longDate": "d. MMMM y",
    "medium": "d. M. y H:mm:ss",
    "mediumDate": "d. M. y",
    "mediumTime": "H:mm:ss",
    "short": "dd.MM.yy H:mm",
    "shortDate": "dd.MM.yy",
    "shortTime": "H:mm"
  },
  "NUMBER_FORMATS": {
    "CURRENCY_SYM": "K\u010d",
    "DECIMAL_SEP": ",",
    "GROUP_SEP": "\u00a0",
    "PATTERNS": [
      {
        "gSize": 3,
        "lgSize": 3,
        "maxFrac": 3,
        "minFrac": 0,
        "minInt": 1,
        "negPre": "-",
        "negSuf": "",
        "posPre": "",
        "posSuf": ""
      },
      {
        "gSize": 3,
        "lgSize": 3,
        "maxFrac": 2,
        "minFrac": 2,
        "minInt": 1,
        "negPre": "-",
        "negSuf": "\u00a0\u00a4",
        "posPre": "",
        "posSuf": "\u00a0\u00a4"
      }
    ]
  },
  "id": "cs-cz",
  "pluralCat": function(n, opt_precision) {  var i = n | 0;  var vf = getVF(n, opt_precision);  if (i == 1 && vf.v == 0) {    return PLURAL_CATEGORY.ONE;  }  if (i >= 2 && i <= 4 && vf.v == 0) {    return PLURAL_CATEGORY.FEW;  }  if (vf.v != 0) {    return PLURAL_CATEGORY.MANY;  }  return PLURAL_CATEGORY.OTHER;}
});
}]);

'use strict';

(function () {

    var IntroController = function () {
    };
    var RulesController = function () {
    };
    var ProgramController = function () {
    };
    var ContactController = function () {
    };
    var PracticalController = function () {
    };

    angular.module('ec2016')
        .controller('IntroController', IntroController)
        .config(["$stateProvider", function ($stateProvider) {
            return $stateProvider.state('intro', {
                url: '/',
                templateUrl: 'views/templates/intro.html',
                controller: 'IntroController'
            });
        }])
        .controller('RulesController', RulesController)
        .config(["$stateProvider", function ($stateProvider) {
            return $stateProvider.state('rules', {
                url: '/rules',
                templateUrl: 'views/templates/rules.html',
                controller: 'RulesController'
            });
        }])
        .controller('ProgramController', ProgramController)
        .config(["$stateProvider", function ($stateProvider) {
            return $stateProvider.state('program', {
                url: '/program',
                templateUrl: 'views/templates/program.html',
                controller: 'ProgramController'
            });
        }])
        .controller('ContactController', ContactController)
        .config(["$stateProvider", function ($stateProvider) {
            return $stateProvider.state('contact', {
                url: '/contact',
                templateUrl: 'views/templates/contact.html',
                controller: 'ContactController'
            });
        }])
        .controller('PracticalController', PracticalController)
        .config(["$stateProvider", function ($stateProvider) {
            return $stateProvider.state('practical', {
                url: '/practical',
                templateUrl: 'views/templates/practical.html',
                controller: 'PracticalController'
            });
        }]);
})();
'use strict';

(function () {

    var NavbarController = function ($rootScope, $scope, $translate, $state) {
        $scope.$state = $state;
        $scope.changeLanguage = function (key) {
            $translate.use(key);
        };
        $scope.getLanguage = function() {
            return $translate.use();
        };
    };
    NavbarController.$inject = ["$rootScope", "$scope", "$translate", "$state"];

    angular.module('ec2016')
        .controller('NavbarController', NavbarController);
})();
'use strict';

(function () {

    var RegistrationController = function ($scope, $filter) {
        var nonplayer = ' <span class="glyphicon glyphicon-ban-circle" title="nonplayer"></span>';
        var u19 = ' <span class="glyphicon glyphicon-education" title="U19"></span>';
        $scope.panels = [
            {
                country: 'ITALY',
                code: 'it',
                players: [
                    'Ayesh Vanderlan',
                    'Gianluca Cristiani',
                    'Wasantha Welikumbura',
                    'Paolo Martinelli',
                    'Amitha Ubhayathunga',
                    'Wipul Priyantha Neleththi',
                    'Francesco Ventola',
                    'Elisa Zucchiatti',
                    'Sajith Thenahandi Kumara',
                    'Patrick Philips',
                    'Prasad Aluthgama',
                    'Niccolò Gallo',
                    'Daniele Da Fatti',
                    'Sumith Wickrama',
                    'Anuradha Fernando',
                    'Haritha Weerawarnakula',
                    'Lele Emanuele Gaifas',
                    'Luigi Cartolano',
                    'David Kariyavasam',
                    'Kirthi Edirisinghe',
                    'Rosanna Stedile',
                    'Thushari Gosthinna',
                    'Deepanie Fonseka',
                    'Francesca Gallo' + nonplayer,
                    'Renate Weber' + nonplayer,
                    'Lahiru Fernando',
                ]
            },
            {
                country: 'CZECH_REPUBLIC',
                code: 'cz',
                players: [
                    'František Červenka',
                    'František Rezek',
                    'Lukáš Navrátil',
                    'Romana Králová',
                    'Matěj Bednář',
                    'Majda Novotná' + u19,
                    'Ondřej Kubíček' + u19,
                    'Zdeněk Sviták',
                    'Karlos Novák',
                    'Tomáš Chmelař' + nonplayer,
                    'Zdenička Chmelařová' + nonplayer,
                    'Aleš Formánek',
                    'Ondřej Chmelař',
                    'Honza Těšitel' + nonplayer,
                    'Sekhesh Vadakkeasarikandy',
                    'Pavel Schierl',
                    'Míra Černohous',
                    'Filip Smoljak',
                ]
            },
            {
                country: 'GERMANY',
                code: 'de',
                players: [
                    'Johannes Jörg',
                    'Tobias Krüger',
                    'Dirk Polchow',
                    'Heiko Wurst',
                    'Yogesh Kulkarni',
                    'Longin Kowalski',
                    'Paul Schneider',
                    'Nick Humbert',
                    'Kristian Rosin',
                    'Mürsel Günes',
                    'Frank Fehr',
                    'Wolfgang Peter',
                    'Patrick Joiko',
                    'Uwe Schneider',
                    'Christian Wendker',
                    'Purkayastha Nirupam',
                    'Steffen Eder',
                    'Armin Steiner',
                    'Sarah Stroebe',
                    'Thomas Janßen',
                    'Gunter Seibert' + nonplayer,
                    'Mary Grace Krüger' + nonplayer,
                    'Amari-Sophie Krüger' + nonplayer,
                    'Jan-Oliver Rock',
                    'Michael Schäfer',
                    'Andreas Hurtig',
                    'Roman Grabrucker',
                    'Hans Faller',
                    'Sissi Schäfer',
                    'Armin Schneider',
                ]
            },
            {
                country: 'POLAND',
                code: 'pl',
                players: [
                    'Robert Bany',
                    'Nikodem Błaut',
                    'Witold Błaut' + u19,
                    'Paweł Gajda',
                    'Grzegorz Góra',
                    'Viktoria Góra',
                    'Piotr Hink',
                    'Eliza Lipińska',
                    'Kacper Lipiński' + nonplayer + u19,
                    'Paulina Nowakowska',
                    'Jakub Nowakowski',
                    'Bartosz Sasiński',
                    'Jakub Sasiński',
                    'Leon Wroczyński' + nonplayer + u19,
                    'Paweł Wroczyński',
                ]
            },
            {
                country: 'UK',
                code: 'gb',
                players: [
                    'Natvarsinh Chavda',
                    'Mohamed Sadurdeen Nilam',
                    'Ish Kumar',
                    'Chandan Narkar',
                    'Sandesh Karekar',
                    'Amar Sanakal',
                    'Premsingh Prasad Dix',
                    'Princila Jain Dix',
                    'Priscila Dix' + u19,
                    'Raphel Dix' + u19,
                    'Rachel Dix' + u19,
                    'Prashant Pangare',
                    'Harvey Gomes',
                    'Packiyaraj Indiraraj',
                    'Nagarjah Thavanesan',
                    'Mohammed Fazloon',
                    'Rajni Bala' + nonplayer,
                    'Kalpana Chavda' + nonplayer,
                    'Kamlesh Dabhi' + nonplayer,
                    'Naina Dabhi' + nonplayer,
                    'Agnieszka Mierzejewska' + nonplayer,
                ]
            },
            {
                country: 'FRANCE',
                code: 'fr',
                players: [
                    'Thierry Berthelemy',
                    'Lucien Cano',
                    'Stéphane Cano',
                    'Tifenn Cano' + u19,
                    'Matthieu Chatelain',
                    'Pierre Dubois',
                    'Frédéric Dugué' + nonplayer,
                    'Nadège Dugué',
                    'Patrice Girault',
                    'Gladwin Hettiyakandage',
                    'Lucas Keram',
                    'Selvarasha Kugathas',
                    'Benoît Lerouge',
                    'Frédéric Lusardi',
                    'Eric Messeant',
                    'Thomas Messeant',
                    'Vinay Palande',
                    'Yoann Pidial',
                    'Rudy Roussel',
                    'Véronique Roussel' + nonplayer,
                    'Alain Sieger',
                    'Kevin Sieger',
                    'Malik Suleman Nathoo',
                    'Nisanthan Thavarajasingam',
                    'Rémy Toubert',
                    'Mouraly Venou',
                    'Anjula Wannuka Fernando',
                    'Antoine Warnakulasuriya F.',
                    'Kishani Warnakulasuriya F.' + nonplayer,
                    'Alfred Rajadurai',
                    'Yoann Olivier',
                    'Sabrina Yousfi' + nonplayer,
                ]
            },
            {
                country: 'SWITZERLAND',
                code: 'ch',
                players: [
                    'Josef Meyer',
                    'Lorenzo Hürlimann',
                    'Stefan Eigenmann',
                    'Kurt Scherrer',
                    'Werner Samland',
                    'Raja Krishnan',
                    'Babu Maghesh',
                    'Anita Muruganandam',
                    'Barbara Thomas',
                ]
            },
            {
                country: 'SERBIA',
                code: 'rs',
                players: [
                    'Aleksandar Bankovic',
                    'Aleksandar Pavlovic',
                    'Momcilo Danic',
                    'Aleksandar Tanaskovic',
                    'Vladimir Saric',
                    'Dragomir Protic',
                ]
            },
            {
                country: 'BULGARIA',
                code: 'bg',
                players: [
                    'Ivaylo Aleksandrov',
                    'Alexander Vatchev',
                ]
            },
            {
                country: 'CROATIA',
                code: 'hr',
                players: [
                    'Nebojsa Radenovic',
                    'Robert Didara',
                ]
            },
            {
                country: 'DENMARK',
                code: 'dk',
                players: [
                    'Swapnil Deshpande',
                    'Yuvaraj Eswaramoorthy',
                    'Sampath Swamy',
                    'Antonio Sylvester Vethanayagam',
                    'Kalyan Pushpala',
                ]
            },
            {
                country: 'IRELAND',
                code: 'ie',
                players: [
                    'Mehedi Hassan',
                ]
            },
        ];
    };
    RegistrationController.$inject = ["$scope", "$filter"];

    angular.module('ec2016')
        .controller('RegistrationController', RegistrationController)
        .config(["$stateProvider", function ($stateProvider) {
            return $stateProvider.state('registration', {
                url: '/registration',
                templateUrl: 'views/templates/registration.html',
                controller: 'RegistrationController'
            });
        }]);
})();